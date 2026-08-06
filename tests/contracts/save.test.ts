import { describe, expect, it } from 'vitest';

import { parseSaveEnvelope } from '../../packages/contracts/src/index';

function validState(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    contentVersion: 'longzhong_content_001',
    chapterId: 'longzhong',
    actId: 'act_01',
    sceneId: 'scene_01_briefing',
    metrics: {
      war_readiness: 12,
      liu_bei_trust: 8,
      zhuge_liang_recognition: 0,
      officer_cohesion: 10,
    },
    confirmedFacts: {
      met_xu_shu: true,
    },
    consumedActionIds: ['act_01_observe_formation'],
    activeRoleId: null,
    sequence: 3,
  };
}

function validSave(): Record<string, unknown> {
  return {
    contractVersion: 1,
    slotId: 'autosave',
    contentVersion: 'longzhong_content_001',
    createdAtMs: 1_786_000_000_000,
    updatedAtMs: 1_786_000_000_100,
    state: validState(),
  };
}

describe('save contract', () => {
  it('reads a versioned deterministic state', () => {
    const save = parseSaveEnvelope(validSave());
    expect(save.state.metrics.war_readiness).toBe(12);
    expect(save.state.confirmedFacts.met_xu_shu).toBe(true);
  });

  it('rejects unknown future versions', () => {
    expect(() => parseSaveEnvelope({ ...validSave(), contractVersion: 9 })).toThrow(/Unsupported/);
  });

  it('rejects time reversal and unknown metric keys', () => {
    expect(() => parseSaveEnvelope({ ...validSave(), updatedAtMs: 1_785_999_999_999 })).toThrow(
      /earlier/,
    );

    const state = validState();
    state.metrics = { ...(state.metrics as object), secret_favor: 99 };
    expect(() => parseSaveEnvelope({ ...validSave(), state })).toThrow(/unknown fields/);
  });
});
