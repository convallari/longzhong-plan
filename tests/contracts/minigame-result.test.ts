import { describe, expect, it } from 'vitest';

import { parseMiniGameResult } from '../../packages/contracts/src/index';

function validResult(): Record<string, unknown> {
  return {
    contractVersion: 1,
    runId: 'run_001',
    minigameId: 'break_formation',
    outcome: 'success',
    score: 82,
    tags: ['kept_retreat_route', 'timely_signal'],
    completedAtMs: 1_786_000_000_000,
    stats: {
      mistakes: 1,
      used_hint: false,
    },
  };
}

describe('minigame result contract', () => {
  it('normalizes a bounded result without narrative effects', () => {
    const result = parseMiniGameResult(validResult());
    expect(result.score).toBe(82);
    expect(result.tags).toContain('timely_signal');
  });

  it('rejects out-of-range scores', () => {
    expect(() => parseMiniGameResult({ ...validResult(), score: 101 })).toThrow();
    expect(() => parseMiniGameResult({ ...validResult(), score: -1 })).toThrow();
  });

  it('rejects direct game-state effects', () => {
    expect(() =>
      parseMiniGameResult({ ...validResult(), effects: [{ metric: 'war_readiness', delta: 20 }] }),
    ).toThrow(/unknown fields/);
  });
});
