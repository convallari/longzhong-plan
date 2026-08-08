import { describe, expect, it } from 'vitest';

import { migrateSaveEnvelope, parseSaveEnvelope } from '../../packages/contracts/src/index';

function validMemory(): Record<string, unknown> {
  return {
    memoryId: 'memory.zhuge.constraint-answer.001',
    characterId: 'zhuge-liang',
    sourceEventId: 'event.act3.constraint-answer',
    contentVersion: 'longzhong_content_002',
    chapterId: 'longzhong',
    actId: 'act.longzhong.second-visit',
    sceneId: 'scene.act3.unnamed-cultivator',
    semanticId: 'memory-semantic.player-acknowledged-constraints',
    topicIds: ['topic.rulership.constraints'],
    salience: 'high',
    sequence: 6,
    relation: null,
    effects: [
      {
        kind: 'knowledge_acquired',
        factId: 'fact.zhuge.heard-constraint-answer',
      },
      {
        kind: 'evaluation_set',
        evaluationId: 'evaluation.zhuge.player-reliability',
        levelId: 'evaluation-level.worth-asking-again',
      },
      { kind: 'matter_opened', matterId: 'matter.zhuge.follow-up.001' },
    ],
  };
}

function validV2State(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    contentVersion: 'longzhong_content_002',
    chapterId: 'longzhong',
    actId: 'act.longzhong.second-visit',
    sceneId: 'scene.act3.return-report',
    confirmedFacts: {
      'fact.player.authorized-delivery': true,
      'fact.zhuge.heard-constraint-answer': true,
    },
    consumedActionIds: ['action.act3.answer-cultivator'],
    processedCommandIds: ['command.act3.answer-cultivator.001'],
    playerState: {
      roleId: 'role.liu-bei-personal-guard',
      dutyIds: ['duty.authorized-delivery'],
    },
    knowledge: [
      {
        knower: { kind: 'player' },
        factId: 'fact.player.authorized-delivery',
        source: 'told',
        sourceEventId: 'event.act3.delivery-authorized',
        acquiredSequence: 2,
      },
      {
        knower: { kind: 'character', characterId: 'zhuge-liang' },
        factId: 'fact.zhuge.heard-constraint-answer',
        source: 'witnessed',
        sourceEventId: 'event.act3.constraint-answer',
        acquiredSequence: 6,
      },
    ],
    characterStates: [
      {
        characterId: 'zhuge-liang',
        evaluations: [
          {
            evaluationId: 'evaluation.zhuge.player-reliability',
            levelId: 'evaluation-level.worth-asking-again',
            evidenceMemoryIds: ['memory.zhuge.constraint-answer.001'],
            updatedSequence: 6,
          },
        ],
      },
    ],
    memories: [validMemory()],
    openMatters: [
      {
        matterId: 'matter.zhuge.follow-up.001',
        characterId: 'zhuge-liang',
        kind: 'follow_up',
        topicId: 'topic.rulership.constraints',
        openedByMemoryId: 'memory.zhuge.constraint-answer.001',
        dueSceneId: 'scene.act4.identity-reveal',
      },
    ],
    sequence: 6,
  };
}

function validV2Save(): Record<string, unknown> {
  return {
    contractVersion: 2,
    slotId: 'autosave',
    contentVersion: 'longzhong_content_002',
    createdAtMs: 1_786_000_000_000,
    updatedAtMs: 1_786_000_000_100,
    state: validV2State(),
    checksum: '12345678',
  };
}

function validV1Save(): Record<string, unknown> {
  return {
    contractVersion: 1,
    slotId: 'autosave',
    contentVersion: 'longzhong_content_001',
    createdAtMs: 1_786_000_000_000,
    updatedAtMs: 1_786_000_000_100,
    checksum: 'legacy-checksum',
    state: {
      schemaVersion: 1,
      contentVersion: 'longzhong_content_001',
      chapterId: 'longzhong',
      actId: 'act_01',
      sceneId: 'scene_01_briefing',
      metrics: {
        war_readiness: 12,
        liu_bei_trust: 8,
        zhuge_liang_recognition: 99,
        officer_cohesion: 10,
      },
      confirmedFacts: { 'fact.met-xu-shu': true },
      consumedActionIds: ['action.observe-formation'],
      activeRoleId: 'role.liu-bei-personal-guard',
      sequence: 3,
    },
  };
}

describe('save contract v2', () => {
  it('round-trips a strictly validated v2 state', () => {
    const save = parseSaveEnvelope(validV2Save());
    expect(save.state.characterStates[0]?.characterId).toBe('zhuge-liang');
    expect(parseSaveEnvelope(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('migrates v1 deterministically without inventing knowledge or preserving metrics', () => {
    const migrated = migrateSaveEnvelope(validV1Save());

    expect(migrated.contractVersion).toBe(2);
    expect(migrated.state.schemaVersion).toBe(2);
    expect(migrated.state.confirmedFacts['fact.met-xu-shu']).toBe(true);
    expect(migrated.state.consumedActionIds).toEqual(['action.observe-formation']);
    expect(migrated.state.playerState).toEqual({
      roleId: 'role.liu-bei-personal-guard',
      dutyIds: [],
    });
    expect(migrated.state.knowledge).toEqual([]);
    expect(migrated.state.characterStates).toEqual([]);
    expect(migrated.state.memories).toEqual([]);
    expect(migrated.state.openMatters).toEqual([]);
    expect(migrated).not.toHaveProperty('checksum');
    expect(migrated.state).not.toHaveProperty('metrics');
    expect(migrateSaveEnvelope(migrated)).toEqual(migrated);
    expect(migrateSaveEnvelope(validV1Save())).toEqual(migrated);
  });

  it('rejects unsupported versions, time reversal, and mismatched content versions', () => {
    expect(() => parseSaveEnvelope({ ...validV2Save(), contractVersion: 9 })).toThrow(
      /Unsupported/,
    );
    expect(() => migrateSaveEnvelope({ ...validV1Save(), contractVersion: 9 })).toThrow(
      /Unsupported/,
    );
    expect(() => parseSaveEnvelope({ ...validV2Save(), updatedAtMs: 1_785_999_999_999 })).toThrow(
      /earlier/,
    );
    expect(() =>
      parseSaveEnvelope({ ...validV2Save(), contentVersion: 'different-content' }),
    ).toThrow(/must match/);
  });

  it('does not let the strict v2 parser silently migrate v1 data', () => {
    expect(() => parseSaveEnvelope(validV1Save())).toThrow(/Unsupported/);
  });
});
