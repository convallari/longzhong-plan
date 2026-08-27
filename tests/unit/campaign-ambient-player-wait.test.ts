import { describe, expect, it } from 'vitest';

import { ACT1_CAMPAIGN_DEFINITION } from '../../packages/chapter-content/src/index';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseWorldState,
  stableId,
  type AiWorldEvolutionResponse,
  type WorldEvent,
} from '../../packages/contracts/src/index';
import {
  applyCampaignPlayerResponseExpectation,
  campaignPlayerInactivityCount,
  createCampaignWorldInitialState,
  currentCampaignHook,
  recordCampaignPlayerInactivity,
} from '../../packages/game-domain/src/index';

function noActiveHookState() {
  const initial = createCampaignWorldInitialState();
  return parseWorldState({
    ...initial,
    campaign: {
      ...initial.campaign,
      completedOpportunityIds: ACT1_CAMPAIGN_DEFINITION.hooks.map((hook) => hook.hookId),
    },
  });
}

function askingEvent(previous: ReturnType<typeof noActiveHookState>, revision: number) {
  const eventId = stableId.domainEvent(`event.campaign.ambient-wait.${revision}`);
  return {
    eventId,
    revision,
    occurredAtMs: previous.simulationTimeMs,
    kind: 'npc_utterance',
    visibility: 'character_experience',
    actorId: stableId.character('liu-bei'),
    audienceCharacterIds: ['player'],
    actionTag: 'world-action.campaign.respond-to-player',
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: stableId.character('liu-bei'),
        addressedCharacterIds: ['player'],
        text: '你方才所言可有亲眼依据？',
      },
    ],
    sceneContext: {
      actId: previous.actId,
      sceneId: previous.sceneId,
      locationId: previous.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'primary_response',
  } satisfies WorldEvent;
}

function responseFor(event: ReturnType<typeof askingEvent>): AiWorldEvolutionResponse {
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(`request.${event.eventId}`),
    basedOnRevision: event.revision - 1,
    actionTag: event.actionTag,
    resolution: { kind: 'scene_response', status: 'success' },
    beats: event.beats,
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'requested',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 0,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '审慎',
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  };
}

function appendAsAccepted(previous: ReturnType<typeof noActiveHookState>, event: WorldEvent) {
  return parseWorldState({
    ...previous,
    revision: event.revision,
    eventLog: [...previous.eventLog, event],
  });
}

describe('campaign ambient player response wait', () => {
  it('binds a real NPC question to its source event even when no hook remains active', () => {
    const previous = noActiveHookState();
    expect(currentCampaignHook(previous)).toBeNull();
    const event = askingEvent(previous, 1);
    const waiting = applyCampaignPlayerResponseExpectation(
      previous,
      appendAsAccepted(previous, event),
      responseFor(event),
    );

    expect(waiting.campaign.pendingPlayerResponse).toMatchObject({
      requestedByCharacterId: 'liu-bei',
      sourceEventId: event.eventId,
      opportunityId: event.eventId,
      ownership: 'ambient',
    });

    const inactive = recordCampaignPlayerInactivity(waiting);
    expect(inactive.campaign.pendingPlayerResponse).toBeNull();
    expect(inactive.eventLog.at(-1)).toMatchObject({
      kind: 'environment',
      rootEventId: event.eventId,
      actionTag: expect.stringContaining(event.eventId),
    });
    expect(campaignPlayerInactivityCount(inactive)).toBe(1);
  });

  it('still rejects another formal wait after visible inactivity without a hook', () => {
    const previous = noActiveHookState();
    const firstEvent = askingEvent(previous, 1);
    const waiting = applyCampaignPlayerResponseExpectation(
      previous,
      appendAsAccepted(previous, firstEvent),
      responseFor(firstEvent),
    );
    const inactive = recordCampaignPlayerInactivity(waiting);
    const repeatedEvent = askingEvent(inactive, inactive.revision + 1);

    expect(() =>
      applyCampaignPlayerResponseExpectation(
        inactive,
        appendAsAccepted(inactive, repeatedEvent),
        responseFor(repeatedEvent),
      ),
    ).toThrow(/cannot wait for the player again/i);
  });
});
