import { describe, expect, it } from 'vitest';

import {
  parseMiniGameHostEvent,
  parseMiniGameLaunchRequest,
  parseMiniGameResult,
} from '../../packages/contracts/src/index';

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

  it('validates the host launch envelope separately from the result', () => {
    const request = parseMiniGameLaunchRequest({
      protocolVersion: 1,
      runId: 'run_001',
      minigameId: 'break_formation',
      scenarioId: 'scenario.act1.signal-drill',
      seed: 'seed.test.1',
      difficultyPresetId: 'difficulty.standard',
      dutyId: 'duty.act1.scout',
      locale: 'zh-CN',
      accessibility: {
        reducedMotion: false,
        subtitles: true,
        musicVolume: 70,
        effectsVolume: 80,
      },
    });
    expect(request.scenarioId).toBe('scenario.act1.signal-drill');
    expect(() => parseMiniGameLaunchRequest({ protocolVersion: 1 })).toThrow(/unknown|runId/i);
  });

  it('accepts only versioned ready/completed/error host events', () => {
    expect(
      parseMiniGameHostEvent({ protocolVersion: 1, type: 'ready', runId: 'run_001' }),
    ).toMatchObject({ type: 'ready', runId: 'run_001' });
    expect(
      parseMiniGameHostEvent({
        protocolVersion: 1,
        type: 'completed',
        runId: 'run_001',
        result: validResult(),
      }),
    ).toMatchObject({ type: 'completed', runId: 'run_001' });
    expect(() =>
      parseMiniGameHostEvent({
        protocolVersion: 1,
        type: 'completed',
        runId: 'run_001',
        result: validResult(),
        metricDelta: 99,
      }),
    ).toThrow(/unknown fields/);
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
