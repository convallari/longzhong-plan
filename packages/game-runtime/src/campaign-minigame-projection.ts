import {
  campaignMiniGameScenarioFor,
  type CampaignSceneHookDefinition,
} from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

import type { CampaignWorldMiniGameView } from './world-types';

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
          },
  };
}
