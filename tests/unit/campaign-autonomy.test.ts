import { describe, expect, it } from 'vitest';

import { parseWorldState, stableId, type WorldState } from '../../packages/contracts/src/index';
import {
  CAMPAIGN_PLAYER_RESPONSE_DELAY_MS,
  createCampaignWorldInitialState,
  currentCampaignOpportunity,
  nextCampaignSilenceActor,
  recordCampaignPlayerSilence,
} from '../../packages/game-domain/src/index';

function waitingState(expectation: 'requested' | 'duty_required'): WorldState {
  const initial = createCampaignWorldInitialState();
  const opportunity = currentCampaignOpportunity(initial)!;
  const requestedBy = initial.characterStates.find((character) => character.present)!.characterId;
  const eventId = stableId.domainEvent('event.world.1');
  return parseWorldState({
    ...initial,
    revision: 1,
    eventLog: [
      {
        eventId,
        revision: 1,
        occurredAtMs: 0,
        kind: 'npc_utterance',
        visibility: 'character_experience',
        actorId: requestedBy,
        audienceCharacterIds: ['player'],
        actionTag: 'world-action.campaign.request-player-response',
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: requestedBy,
            addressedCharacterIds: ['player'],
            text: '此事需要你现在作答。',
          },
        ],
        sceneContext: {
          actId: initial.actId,
          sceneId: initial.sceneId,
          locationId: initial.playerState.locationId,
        },
        destinationLocationId: null,
        establishedCharacterIds: [],
        interactionId: null,
        rootEventId: null,
        turnRole: 'autonomous',
      },
    ],
    campaign: {
      ...initial.campaign,
      pendingPlayerResponse: {
        requestedByCharacterId: requestedBy,
        sourceEventId: eventId,
        expectation,
        opportunityId: opportunity.opportunityId,
        dutyId: expectation === 'duty_required' ? initial.playerState.dutyIds[0]! : null,
      },
    },
  });
}

describe('campaign autonomous player-wait handling', () => {
  it('records an explicit duty silence once, applies a deterministic minor coordination cost, and hands the scene to another present NPC', () => {
    const state = waitingState('duty_required');
    const requestedBy = state.campaign.pendingPlayerResponse!.requestedByCharacterId;

    const timedOut = recordCampaignPlayerSilence(
      state,
      'command.campaign.player-silence.1',
      CAMPAIGN_PLAYER_RESPONSE_DELAY_MS,
    );

    expect(timedOut.campaign.pendingPlayerResponse).toBeNull();
    expect(timedOut.campaign.metrics.coordination).toBe(47);
    expect(timedOut.campaign.metricEvidence.at(-1)).toMatchObject({
      delta: -3,
      metricId: 'coordination',
    });
    expect(timedOut.eventLog.at(-1)).toMatchObject({
      actorId: 'environment',
      actionTag: 'world-action.player.response-timeout',
    });
    expect(nextCampaignSilenceActor(timedOut, requestedBy)).not.toBe(requestedBy);
  });

  it('keeps an ordinary requested-reply timeout neutral', () => {
    const state = waitingState('requested');

    const timedOut = recordCampaignPlayerSilence(
      state,
      'command.campaign.player-silence.neutral',
      CAMPAIGN_PLAYER_RESPONSE_DELAY_MS,
    );

    expect(timedOut.campaign.metrics).toEqual(state.campaign.metrics);
    expect(timedOut.campaign.metricEvidence).toEqual(state.campaign.metricEvidence);
    expect(timedOut.campaign.playerSilenceCount).toBe(1);
  });
});
