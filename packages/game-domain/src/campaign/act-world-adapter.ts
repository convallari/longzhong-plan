import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type CampaignActDefinition,
  type CampaignSceneHookDefinition,
} from '@longzhong/chapter-content';
import { parseWorldState, stableId, type WorldState } from '@longzhong/contracts';

import { completeCampaignAct, enterCampaignAct } from './campaign-act-settlement';
import { nextCampaignMilestone } from './campaign-ai-context';
import {
  campaignHookCompleted,
  campaignHookForScene,
  selectCampaignHook,
} from './campaign-hook-progress';

export interface ActWorldAdapter {
  readonly actId: string;
  readonly definition: CampaignActDefinition;
  enter(state: WorldState): WorldState;
  currentHook(state: WorldState): CampaignSceneHookDefinition | null;
  advanceAfterSceneAction(state: WorldState): WorldState;
  complete(state: WorldState): WorldState;
}

function appendReaderInterlude(state: WorldState, hook: CampaignSceneHookDefinition): WorldState {
  const interlude = hook.readerInterlude;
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
          depictedCharacterIds: [],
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

function currentHook(
  definition: CampaignActDefinition,
  state: WorldState,
): CampaignSceneHookDefinition | null {
  return selectCampaignHook(definition, state, nextCampaignMilestone(state)?.attractorId ?? null);
}

function movePresentGroup(
  state: WorldState,
  definition: CampaignActDefinition,
  hook: CampaignSceneHookDefinition,
): WorldState {
  const participantIds = new Set(definition.participantCharacterIds);
  return parseWorldState({
    ...state,
    sceneId: stableId.scene(hook.sceneId),
    playerState: { ...state.playerState, locationId: hook.locationId },
    characterStates: state.characterStates.map((character) =>
      character.present && participantIds.has(character.characterId)
        ? { ...character, locationId: hook.locationId }
        : character,
    ),
  });
}

class CampaignActWorldAdapter implements ActWorldAdapter {
  readonly actId: string;

  constructor(readonly definition: CampaignActDefinition) {
    this.actId = definition.actId;
  }

  enter(state: WorldState): WorldState {
    return enterCampaignAct(this.definition, state);
  }

  currentHook(state: WorldState) {
    return currentHook(this.definition, state);
  }

  advanceAfterSceneAction(state: WorldState): WorldState {
    if (state.actId !== this.actId) throw new TypeError('Act adapter does not own this state');
    const sceneHook = campaignHookForScene(this.definition, state.sceneId);
    const withInterlude =
      sceneHook !== null && campaignHookCompleted(state, sceneHook)
        ? appendReaderInterlude(state, sceneHook)
        : state;
    const next = this.currentHook(withInterlude);
    if (next === null || next.sceneId === withInterlude.sceneId) return withInterlude;
    return movePresentGroup(withInterlude, this.definition, next);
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
