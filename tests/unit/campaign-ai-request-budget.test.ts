import { describe, expect, it } from 'vitest';

import { parseWorldState, stableId, type WorldEvent } from '../../packages/contracts/src/index';
import {
  buildCampaignWorldEvolutionRequest,
  createCampaignWorldInitialState,
} from '../../packages/game-domain/src/index';
import { CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES } from '../../packages/game-domain/src/campaign/campaign-ai-request-budget';

const GATEWAY_BODY_LIMIT_BYTES = 32_768;

function utf8Bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function stateWithLongRelevantHistory(eventCount: number) {
  const initial = createCampaignWorldInitialState();
  const actor = initial.characterStates.find((character) => character.present)!;
  const eventLog: WorldEvent[] = Array.from({ length: eventCount }, (_, index) => {
    const playerEvent = index === eventCount - 2;
    return {
      eventId: stableId.domainEvent(`event.request-budget.${index + 1}`),
      revision: index + 1,
      occurredAtMs: (index + 1) * 1_000,
      kind: playerEvent ? 'player_utterance' : 'npc_action',
      visibility: 'character_experience',
      actorId: playerEvent ? 'player' : actor.characterId,
      audienceCharacterIds: playerEvent ? [actor.characterId] : [],
      actionTag: playerEvent
        ? 'player-input.test.request-budget'
        : 'world-action.test.request-budget',
      beats: [
        {
          kind: playerEvent ? 'player_input' : 'stage_direction',
          phase: 'action_result',
          text: `第${index + 1}项旧现场：${'此前已经发生且不可重复叙述的公开行动。'.repeat(70)}`,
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
    };
  });
  return {
    actorId: actor.characterId,
    state: parseWorldState({
      ...initial,
      revision: eventCount,
      simulationTimeMs: eventCount * 1_000,
      eventLog,
    }),
  };
}

describe('campaign AI request byte budget', () => {
  it('keeps the operating budget below the gateway hard limit', () => {
    expect(CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES).toBeLessThan(GATEWAY_BODY_LIMIT_BYTES);
  });

  it('keeps accumulated relevant history below the gateway body limit without losing the latest event', () => {
    const { actorId, state } = stateWithLongRelevantHistory(20);
    const latestEvent = state.eventLog.at(-1)!;
    const latestPlayerEvent = state.eventLog.at(-2)!;

    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign-byte-budget.large-history',
      actorId,
    );

    expect(utf8Bytes(request)).toBeLessThanOrEqual(CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES);
    expect(request.visibleEvents.at(-1)?.eventId).toBe(latestEvent.eventId);
    expect(request.visibleEvents.map((event) => event.eventId)).toContain(
      latestPlayerEvent.eventId,
    );
    expect(request.visibleEvents.length).toBeLessThan(state.eventLog.length);
  });

  it('keeps the complete relevant history when a normal request already fits', () => {
    const { actorId, state } = stateWithLongRelevantHistory(2);

    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign-byte-budget.small-history',
      actorId,
    );

    expect(request.visibleEvents.map((event) => event.eventId)).toEqual(
      state.eventLog.map((event) => event.eventId),
    );
  });

  it('stays within budget when a four-person scene carries every NPC context', () => {
    const { actorId, state } = stateWithLongRelevantHistory(20);
    const expanded = parseWorldState({
      ...state,
      characterStates: state.characterStates.map((character) =>
        character.characterId === 'guan-yu'
          ? {
              ...character,
              present: true,
              locationId: state.playerState.locationId,
            }
          : character,
      ),
    });

    const request = buildCampaignWorldEvolutionRequest(
      expanded,
      'request.campaign-byte-budget.four-person-scene',
      actorId,
    );

    expect(request.supportingActors).toHaveLength(3);
    expect(utf8Bytes(request)).toBeLessThanOrEqual(CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES);
  });
});
