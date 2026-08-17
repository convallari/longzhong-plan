import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type CampaignActDefinition,
  type CampaignSceneOpportunityDefinition,
} from '@longzhong/chapter-content';
import { parseWorldState, stableId, type WorldState } from '@longzhong/contracts';

import { completeCampaignAct, enterCampaignAct } from './campaign-act-settlement';
import { sceneHookFor, type ActSceneHook } from './act-scene-hooks';
import { campaignOpportunityCompleted } from './campaign-opportunity-progress';

export interface ActWorldAdapter {
  readonly actId: string;
  readonly definition: CampaignActDefinition;
  readonly sceneHook: ActSceneHook | null;
  enter(state: WorldState): WorldState;
  currentOpportunity(state: WorldState): CampaignSceneOpportunityDefinition | null;
  advanceAfterSceneAction(state: WorldState): WorldState;
  complete(state: WorldState): WorldState;
}

function appendReaderInterlude(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition,
): WorldState {
  const interlude = opportunity.readerInterlude;
  if (interlude === undefined) return state;
  if (state.eventLog.some((event) => event.actionTag === interlude.actionTag)) return state;
  const revision = state.revision + 1;
  return parseWorldState({
    ...state,
    revision,
    simulationTimeMs: state.simulationTimeMs + 240_000,
    facts: { ...state.facts, ...interlude.factEffects },
    eventLog: [
      ...state.eventLog,
      {
        eventId: stableId.domainEvent(`event.world.${revision}`),
        revision,
        occurredAtMs: state.simulationTimeMs + 240_000,
        kind: 'history_anchor',
        visibility: 'reader_interlude',
        actorId: 'environment',
        audienceCharacterIds: [],
        actionTag: interlude.actionTag,
        beats: interlude.beats.map((text) => ({
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          text,
        })),
        sceneContext: {
          actId: state.actId,
          sceneId: state.sceneId,
          locationId: state.playerState.locationId,
        },
        destinationLocationId: null,
        establishedCharacterIds: [],
        interactionId: null,
        rootEventId: null,
        turnRole: 'autonomous',
      },
    ],
  });
}

function opportunityReady(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition,
): boolean {
  return (
    (opportunity.scenePrerequisiteFactIds?.every((factId) => state.facts[factId] === true) ??
      true) &&
    (opportunity.scenePrerequisiteAttractorIds?.every(
      (attractorId) =>
        state.attractors.find((attractor) => attractor.attractorId === attractorId)?.status ===
        'satisfied',
    ) ??
      true)
  );
}

function currentOpportunity(
  definition: CampaignActDefinition,
  state: WorldState,
): CampaignSceneOpportunityDefinition | null {
  if (state.actId !== definition.actId) return null;
  const exact = definition.opportunities.find((item) => item.sceneId === state.sceneId);
  if (definition.sceneHookId === undefined && exact !== undefined) return exact;
  return (
    [...definition.opportunities].reverse().find((item) => opportunityReady(state, item)) ??
    exact ??
    null
  );
}

function movePresentGroup(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition,
): WorldState {
  return parseWorldState({
    ...state,
    sceneId: stableId.scene(opportunity.sceneId),
    playerState: { ...state.playerState, locationId: opportunity.locationId },
    characterStates: state.characterStates.map((character) =>
      character.present ? { ...character, locationId: opportunity.locationId } : character,
    ),
  });
}

class CampaignActWorldAdapter implements ActWorldAdapter {
  readonly actId: string;
  readonly sceneHook: ActSceneHook | null;

  constructor(readonly definition: CampaignActDefinition) {
    this.actId = definition.actId;
    this.sceneHook = sceneHookFor(definition);
  }

  enter(state: WorldState): WorldState {
    return enterCampaignAct(this.definition, state);
  }

  currentOpportunity(state: WorldState) {
    return currentOpportunity(this.definition, state);
  }

  advanceAfterSceneAction(state: WorldState): WorldState {
    if (state.actId !== this.actId) throw new TypeError('Act adapter does not own this state');
    if (this.sceneHook !== null) return state;
    const current = this.currentOpportunity(state);
    if (current === null) return state;
    if (!campaignOpportunityCompleted(state, current)) return state;
    const withInterlude = appendReaderInterlude(state, current);
    const index = this.definition.opportunities.indexOf(current);
    const next = this.definition.opportunities
      .slice(index + 1)
      .find((item) => opportunityReady(withInterlude, item));
    return next === undefined ? withInterlude : movePresentGroup(withInterlude, next);
  }

  complete(state: WorldState) {
    return completeCampaignAct(this.definition, state);
  }
}

export class ActWorldAdapterRegistry {
  private readonly adapters: ReadonlyMap<string, ActWorldAdapter>;

  constructor(adapters: readonly ActWorldAdapter[]) {
    this.adapters = new Map(adapters.map((adapter) => [adapter.actId, adapter]));
    if (this.adapters.size !== adapters.length) {
      throw new TypeError('Act adapter ids must be unique');
    }
  }

  get(actId: string): ActWorldAdapter {
    const adapter = this.adapters.get(actId);
    if (adapter === undefined) throw new RangeError(`Unknown campaign act: ${actId}`);
    return adapter;
  }

  list(): readonly ActWorldAdapter[] {
    return [...this.adapters.values()];
  }
}

export const SIX_ACT_WORLD_ADAPTERS = new ActWorldAdapterRegistry(
  SIX_ACT_CAMPAIGN_DEFINITIONS.map((definition) => new CampaignActWorldAdapter(definition)),
);
