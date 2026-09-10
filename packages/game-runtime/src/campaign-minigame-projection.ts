import {
  campaignMiniGameScenarioFor,
  type CampaignSceneHookDefinition,
} from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

import type { CampaignWorldMiniGameView } from './world-types';

const METRIC_LABELS = {
  insight: '洞察',
  execution: '身手',
  coordination: '协同',
  integrity: '信义',
} as const;

export function projectCampaignMiniGameView(
  state: WorldState,
  hook: CampaignSceneHookDefinition | null,
): CampaignWorldMiniGameView | null {
  const scenarioId = hook?.miniGameScenarioId;
  if (scenarioId === undefined) return null;
  const scenario = campaignMiniGameScenarioFor(scenarioId);
  if (scenario === null) return null;
  const run = [...state.campaign.miniGameRuns]
    .reverse()
    .find(
      (candidate) =>
        candidate.scenarioId === scenario.scenarioId && candidate.status !== 'cancelled',
    );
  const activeRun =
    run?.status === 'issued' || run?.status === 'consumed' || run?.status === 'technical_failed'
      ? run
      : undefined;
  const status: CampaignWorldMiniGameView['status'] =
    activeRun?.status === 'issued'
      ? 'issued'
      : activeRun?.status === 'consumed'
        ? 'consumed'
        : activeRun?.status === 'technical_failed'
          ? 'technical_failed'
          : 'available';
  const metricId = scenario.primaryMetricId;
  const metricDelta =
    activeRun?.result === null || activeRun?.result === undefined
      ? null
      : scenario.outcomeDeltas[activeRun.result.outcome];
  return {
    scenarioId: scenario.scenarioId,
    minigameId: scenario.minigameId,
    hookId: scenario.hookId,
    title: scenario.title,
    description: scenario.description,
    status,
    runId: activeRun?.runId ?? null,
    result:
      activeRun?.result === null || activeRun?.result === undefined
        ? null
        : {
            outcome: activeRun.result.outcome,
            score: activeRun.result.score,
            tags: activeRun.result.tags,
            metricEffect:
              metricId === null || metricDelta === null
                ? null
                : {
                    metricId,
                    metricLabel: METRIC_LABELS[metricId],
                    delta: metricDelta,
                  },
          },
  };
}
