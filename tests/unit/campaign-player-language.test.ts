import { describe, expect, it } from 'vitest';

import { parseWorldState } from '../../packages/contracts/src/index';
import {
  completeCampaignMiniGame,
  createCampaignWorldInitialState,
  issueCampaignMiniGame,
} from '../../packages/game-domain/src/index';
import {
  campaignMiniGameOutcomeLabel,
  playerFacingCampaignMetricReason,
} from '../../packages/game-runtime/src/campaign-player-language';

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

const OUTCOMES = [
  ['excellent', 90, '大捷'],
  ['success', 70, '得胜'],
  ['partial', 50, '虽胜有损'],
  ['failed', 20, '失利'],
] as const;

describe('campaign player-facing mini-game language', () => {
  it.each(OUTCOMES)('translates the %s outcome enum', (outcome, score, label) => {
    expect(campaignMiniGameOutcomeLabel(outcome)).toBe(label);

    const runId = `run.campaign.language-${outcome}`;
    const issued = issueCampaignMiniGame(activeSignalScenarioState(), {
      runId,
      scenarioId: 'scenario.act1.signal-drill',
      difficultyPresetId: 'difficulty.standard',
      seed: `seed.${runId}`,
    });
    const committed = completeCampaignMiniGame(issued.state, {
      contractVersion: 1,
      runId,
      minigameId: 'tactical_lane_defense',
      outcome,
      score,
      tags: [],
      completedAtMs: 10_000,
      stats: {},
    });

    expect(
      playerFacingCampaignMetricReason(
        committed.state,
        `metric-evidence.minigame.${runId}`,
        `小游戏战果：${outcome}`,
      ),
    ).toBe(`局部战局${label}`);
  });
});
