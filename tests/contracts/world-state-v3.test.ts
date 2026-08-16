import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  WORLD_STATE_SCHEMA_VERSION,
  parseWorldSaveEnvelope,
  migrateWorldSaveEnvelopeV4,
  migrateWorldSaveEnvelopeV3,
  parseWorldState,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';

function legacyV3Envelope() {
  const state = createAct3WorldInitialState('world-live-ai-001');
  const legacyState = {
    ...state,
    schemaVersion: 3,
    characterStates: state.characterStates.map((character) => {
      const legacy = { ...character } as Record<string, unknown>;
      for (const key of [
        'knowledge',
        'intentions',
        'commitments',
        'unresolvedMatters',
        'relationshipToPlayer',
      ]) {
        Reflect.deleteProperty(legacy, key);
      }
      return { ...legacy, goals: character.intentions.map((intention) => intention.summary) };
    }),
    eventLog: state.eventLog.map((event) => {
      const legacy = { ...event } as Record<string, unknown>;
      for (const key of ['interactionId', 'rootEventId', 'turnRole']) {
        Reflect.deleteProperty(legacy, key);
      }
      return legacy;
    }),
  };
  const withoutInteraction = { ...legacyState } as Record<string, unknown>;
  Reflect.deleteProperty(withoutInteraction, 'activeInteraction');
  Reflect.deleteProperty(withoutInteraction, 'interactionObligations');
  Reflect.deleteProperty(withoutInteraction, 'campaign');
  return {
    contractVersion: 3,
    slotId: 'slot.world.act3',
    contentVersion: 'world-live-ai-001',
    createdAtMs: 10,
    updatedAtMs: 10,
    state: withoutInteraction,
  };
}

describe('WorldState v7', () => {
  it('strictly round-trips the canonical third-act entry state', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    expect(parseWorldState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(state.schemaVersion).toBe(WORLD_STATE_SCHEMA_VERSION);
    expect(state.simulationTimeMs).toBe(0);
    expect(state.characterStates.every((character) => character.trustToPlayer >= 0)).toBe(true);
  });

  it('stores accepted generated events in a v4 envelope without accepting v2 guesses', () => {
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

  it('strictly migrates v3 without inventing knowledge, commitments, or past interactions', () => {
    const migrated = migrateWorldSaveEnvelopeV3(legacyV3Envelope());
    expect(migrated.contractVersion).toBe(WORLD_SAVE_CONTRACT_VERSION);
    expect(migrated.state.schemaVersion).toBe(WORLD_STATE_SCHEMA_VERSION);
    expect(migrated.state.activeInteraction).toBeNull();
    expect(migrated.state.characterStates[0]).toMatchObject({
      knowledge: [],
      commitments: [],
      unresolvedMatters: [],
      intentions: expect.arrayContaining([expect.objectContaining({ sourceEventId: null })]),
    });
    expect(() => migrateWorldSaveEnvelopeV3({ ...legacyV3Envelope(), unexpected: true })).toThrow(
      /unexpected|keys/i,
    );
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

// The two migration assertions intentionally share one legacy screenplay fixture.
// eslint-disable-next-line max-lines-per-function
describe('WorldState v7 ordered screenplay', () => {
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

  it('deterministically migrates v4 event text and action into ordered screenplay beats', () => {
    const state = createAct3WorldInitialState('world-live-ai-004');
    const legacyEvent = {
      eventId: 'event.world.1',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_utterance',
      actorId: 'liu-bei',
      audienceCharacterIds: ['guan-yu'],
      actionTag: 'world-action.act3.continue-current-goal',
      publicText: '云长，随我同去。',
      observableAction: '刘备将礼单收入袖中。',
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'autonomous',
    };
    const envelope = {
      contractVersion: 4,
      slotId: 'slot.world.v4-segments',
      contentVersion: state.contentVersion,
      createdAtMs: 10,
      updatedAtMs: 20,
      state: (() => {
        const legacyState = { ...state } as Record<string, unknown>;
        Reflect.deleteProperty(legacyState, 'campaign');
        return { ...legacyState, schemaVersion: 4, revision: 1, eventLog: [legacyEvent] };
      })(),
    };

    const migrated = migrateWorldSaveEnvelopeV4(envelope);

    expect(migrated.contractVersion).toBe(WORLD_SAVE_CONTRACT_VERSION);
    expect(migrated.state.schemaVersion).toBe(WORLD_STATE_SCHEMA_VERSION);
    expect(migrated.state.eventLog[0]).toMatchObject({
      eventId: legacyEvent.eventId,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: legacyEvent.actorId,
          addressedCharacterIds: legacyEvent.audienceCharacterIds,
          text: legacyEvent.publicText,
        },
        { kind: 'stage_direction', phase: 'action_result', text: legacyEvent.observableAction },
      ],
    });
    expect(JSON.stringify(migrated.state.eventLog[0])).not.toContain('publicText');
  });
});
