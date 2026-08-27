import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  migrateWorldSaveEnvelopeV5,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';

describe('WorldState v5 to screenplay migration', () => {
  it('deterministically preserves text, order, speaker and scene phase without guessing semantics', () => {
    const state = createAct3WorldInitialState('world-live-ai-005');
    const event = {
      eventId: 'event.world.1',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_utterance',
      actorId: 'liu-bei',
      audienceCharacterIds: ['guan-yu', 'zhang-fei'],
      actionTag: 'world-action.act3.advance-story',
      segments: [
        { kind: 'scene_narration', text: '刘备谢过农人，回身接过缰绳。' },
        { kind: 'actor_utterance', text: '走吧，莫要惊扰了先生。' },
        { kind: 'observable_action', text: '众人抵达草庐外。' },
      ],
      destinationLocationId: 'location.act3.cottage-exterior',
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'scene_action',
    };
    const envelope = {
      contractVersion: 5,
      slotId: 'slot.world.v5-screenplay',
      contentVersion: state.contentVersion,
      createdAtMs: 10,
      updatedAtMs: 20,
      state: (() => {
        const legacyState = { ...state } as Record<string, unknown>;
        Reflect.deleteProperty(legacyState, 'campaign');
        return { ...legacyState, schemaVersion: 5, revision: 1, eventLog: [event] };
      })(),
    };

    const migrated = migrateWorldSaveEnvelopeV5(envelope);

    expect(migrated.contractVersion).toBe(WORLD_SAVE_CONTRACT_VERSION);
    expect(migrated.state.eventLog[0]?.beats).toEqual([
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        depictedCharacterIds: [],
        text: '刘备谢过农人，回身接过缰绳。',
      },
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: 'liu-bei',
        addressedCharacterIds: ['guan-yu', 'zhang-fei'],
        text: '走吧，莫要惊扰了先生。',
      },
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: [],
        text: '众人抵达草庐外。',
      },
    ]);
    expect(JSON.stringify(migrated.state.eventLog[0])).not.toContain('segments');
  });
});
