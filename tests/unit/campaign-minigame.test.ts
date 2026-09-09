import { describe, expect, it } from 'vitest';

import { parseWorldState } from '../../packages/contracts/src/index';
import {
  completeCampaignMiniGame,
  createCampaignWorldInitialState,
  abandonCampaignMiniGame,
  issueCampaignMiniGame,
  markCampaignMiniGameRunFailed,
  recoverInterruptedCampaignMiniGames,
} from '../../packages/game-domain/src/index';

function activeSignalScenarioState() {
  const initial = createCampaignWorldInitialState();
  return parseWorldState({
    ...initial,
    sceneId: 'scene.act1.support-breakthrough',
    attractors: initial.attractors.map((attractor) =>
      attractor.attractorId === 'attractor.act1.xushu-recognizes-formation'
        ? { ...attractor, status: 'satisfied', pressure: 100 }
        : attractor,
    ),
  });
}

function result(runId: string, score = 90) {
  return {
    contractVersion: 1,
    runId,
    minigameId: 'tactical_lane_defense',
    outcome: 'excellent',
    score,
    tags: ['signal_clear', 'route_preserved'],
    completedAtMs: 10_000,
    stats: { protected_units: 8, signal_errors: 0, reserve_called: true },
  } as const;
}

describe('campaign mini-game settlement', () => {
  it('issues a run, settles deterministic effects, and replays idempotently', () => {
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId: 'run.campaign.signal-1',
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: 'seed.campaign.signal-1',
    });
    expect(issued.state.revision).toBe(1);
    expect(issued.run.status).toBe('issued');
    expect(issued.state.campaign.miniGameRuns).toHaveLength(1);

    const committed = completeCampaignMiniGame(issued.state, result(issued.run.runId));
    expect(committed.state.campaign.metrics.coordination).toBe(58);
    expect(committed.state.facts['fact.minigame.scenario.act1.signal-drill.signal_clear']).toBe(
      true,
    );
    expect(committed.state.campaign.miniGameRuns[0]?.status).toBe('consumed');

    const replay = completeCampaignMiniGame(committed.state, result(issued.run.runId));
    expect(replay.state).toEqual(committed.state);
    expect(replay.settlement.eventId).toBe(committed.settlement.eventId);
  });

  it('rejects a result that lies about the score band or carries unapproved vocabulary', () => {
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId: 'run.campaign.signal-2',
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: 'seed.campaign.signal-2',
    });
    expect(() =>
      completeCampaignMiniGame(issued.state, {
        ...result(issued.run.runId, 20),
        outcome: 'excellent',
      }),
    ).toThrow(/outcome|band/i);
    expect(() =>
      completeCampaignMiniGame(issued.state, {
        ...result(issued.run.runId),
        tags: ['changes_metric_directly'],
      }),
    ).toThrow(/tag|allowed/i);
  });

  it('keeps a technical stop recoverable and never fabricates a result', () => {
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId: 'run.campaign.signal-3',
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: 'seed.campaign.signal-3',
    });
    const failed = markCampaignMiniGameRunFailed(
      issued.state,
      issued.run.runId,
      'technical_failed',
    );
    expect(failed.campaign.miniGameRuns[0]).toMatchObject({
      status: 'technical_failed',
      result: null,
      settlementEventId: null,
    });
    expect(failed.campaign.metrics).toEqual(issued.state.campaign.metrics);
  });

  it('turns a persisted iframe interruption into an explicit retry state on reload', () => {
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId: 'run.campaign.signal-4',
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: 'seed.campaign.signal-4',
    });
    const recovered = recoverInterruptedCampaignMiniGames(issued.state);
    expect(recovered.campaign.miniGameRuns[0]?.status).toBe('technical_failed');
    expect(recovered.campaign.miniGameRuns[0]?.result).toBeNull();
  });
});

describe('campaign mini-game abandonment', () => {
  it('settles a confirmed abandonment as a failed run with the configured penalty', () => {
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId: 'run.campaign.signal-abandon',
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: 'seed.campaign.signal-abandon',
    });
    const abandoned = abandonCampaignMiniGame(issued.state, issued.run.runId);
    expect(abandoned.state.campaign.metrics.coordination).toBe(45);
    expect(abandoned.state.campaign.miniGameRuns[0]).toMatchObject({
      status: 'consumed',
      result: { outcome: 'failed', score: 0, tags: [], stats: {} },
    });
    expect(abandoned.settlement.delta).toBe(-5);
  });
});
