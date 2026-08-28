import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  WORLD_STATE_SCHEMA_VERSION,
  parseWorldSaveEnvelope,
  parseWorldState,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';

describe('WorldState v8', () => {
  it('strictly round-trips the canonical third-act entry state', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    expect(parseWorldState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(state.schemaVersion).toBe(WORLD_STATE_SCHEMA_VERSION);
    expect(state.simulationTimeMs).toBe(0);
    expect(state.characterStates.every((character) => character.trustToPlayer >= 0)).toBe(true);
  });

  it('stores accepted generated events in a v8 envelope without accepting old versions', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    const save = parseWorldSaveEnvelope({
      contractVersion: WORLD_SAVE_CONTRACT_VERSION,
      slotId: 'slot.world.act3',
      contentVersion: state.contentVersion,
      createdAtMs: 10,
      updatedAtMs: 10,
      state,
    });
    expect(parseWorldSaveEnvelope(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(() => parseWorldSaveEnvelope({ ...save, contractVersion: 2 })).toThrow(/version/i);
  });

  it('rejects invalid trust and dangling event evidence', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    expect(() =>
      parseWorldState({
        ...state,
        characterStates: [
          { ...state.characterStates[0], trustToPlayer: 101 },
          ...state.characterStates.slice(1),
        ],
      }),
    ).toThrow(/trust/i);
    expect(() =>
      parseWorldState({
        ...state,
        characterStates: [
          {
            ...state.characterStates[0],
            knowledge: [
              {
                knowledgeId: 'knowledge.liu-bei.invalid',
                factId: 'fact.unknown',
                sourceKind: 'observed',
                sourceEventId: null,
              },
            ],
          },
          ...state.characterStates.slice(1),
        ],
      }),
    ).toThrow(/unknown fact/i);
  });
});

describe('WorldState v8 ordered screenplay', () => {
  it('round-trips the player as an explicit dialogue audience without inventing an NPC identity', () => {
    const state = createAct3WorldInitialState();
    const event = {
      eventId: 'event.world.1',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_utterance' as const,
      visibility: 'character_experience' as const,
      actorId: state.characterStates[0]!.characterId,
      audienceCharacterIds: ['player'] as const,
      actionTag: 'world-action.act3.respond-to-player',
      beats: [
        {
          kind: 'dialogue' as const,
          phase: 'current_scene' as const,
          speakerId: state.characterStates[0]!.characterId,
          addressedCharacterIds: ['player'] as const,
          text: '亲卫，把你的疑虑说明白。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'primary_response' as const,
    };

    const parsed = parseWorldState({ ...state, revision: 1, eventLog: [event] });

    expect(parsed.eventLog[0]).toMatchObject({
      audienceCharacterIds: ['player'],
      beats: [expect.objectContaining({ addressedCharacterIds: ['player'] })],
    });
  });
});

describe('WorldState v8 multi-speaker screenplay', () => {
  it('round-trips multiple speeches by one actor with an ordered union audience', () => {
    const state = createAct3WorldInitialState();
    const actorId = state.characterStates[0]!.characterId;
    const event = {
      eventId: 'event.world.multi-dialogue',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_utterance' as const,
      visibility: 'character_experience' as const,
      actorId,
      audienceCharacterIds: ['player', 'guan-yu'] as const,
      actionTag: 'world-action.act3.respond-to-player',
      beats: [
        {
          kind: 'dialogue' as const,
          phase: 'current_scene' as const,
          speakerId: actorId,
          addressedCharacterIds: ['player'] as const,
          text: '亲卫，先把沿途所见说明白。',
        },
        {
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          text: '刘备稍作思量。'.repeat(20),
        },
        {
          kind: 'dialogue' as const,
          phase: 'current_scene' as const,
          speakerId: actorId,
          addressedCharacterIds: ['guan-yu'] as const,
          delivery: '停顿片刻后压低声音向众人解释缘由',
          text: '云长，你再核对随行礼数。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'primary_response' as const,
    };

    const parsed = parseWorldState({ ...state, revision: 1, eventLog: [event] });

    expect(parsed.eventLog[0]).toMatchObject({
      audienceCharacterIds: ['player', 'guan-yu'],
      beats: [
        expect.objectContaining({ text: '亲卫，先把沿途所见说明白。' }),
        expect.objectContaining({ text: '刘备稍作思量。'.repeat(20) }),
        expect.objectContaining({
          delivery: '停顿片刻后压低声音向众人解释缘由',
          text: '云长，你再核对随行礼数。',
        }),
      ],
    });
  });
});
