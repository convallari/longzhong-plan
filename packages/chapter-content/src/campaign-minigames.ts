import type { CampaignMiniGameScenarioDefinition } from './campaign-act-types';

const STANDARD_OUTCOME_DELTAS = {
  excellent: 8,
  success: 5,
  partial: -3,
  failed: -5,
} as const;

const DEFAULT_OUTCOME_BANDS = {
  failed: [0, 39],
  partial: [40, 64],
  success: [65, 84],
  excellent: [85, 100],
} as const;

/**
 * Content declares which already-existing mini-game result vocabulary is meaningful here.
 * It contains only the bounded policy vocabulary for this content hook. The domain validates
 * and applies the declared deltas; it still owns the actual state transition.
 */
export const SIX_ACT_MINIGAME_SCENARIOS: readonly CampaignMiniGameScenarioDefinition[] = [
  {
    scenarioId: 'scenario.act1.signal-drill',
    minigameId: 'tactical_lane_defense',
    difficultyPresetId: 'difficulty.standard',
    title: '守住传令线',
    description: '在新野试演中护住传令与退路；这是职责之外的一小段实战演练。',
    actId: 'act1.xinye-trial',
    hookId: 'opportunity.act1.support-breakthrough',
    primaryMetricId: 'coordination',
    allowedTags: ['signal_clear', 'signal_delayed', 'route_preserved', 'formation_broken'],
    allowedStats: {
      protected_units: { kind: 'integer', min: 0, max: 12 },
      signal_errors: { kind: 'integer', min: 0, max: 6 },
      reserve_called: { kind: 'boolean' },
    },
    outcomeBands: DEFAULT_OUTCOME_BANDS,
    outcomeDeltas: STANDARD_OUTCOME_DELTAS,
    settlementPolicyId: 'settlement.act1.signal-drill.v1',
    settlementVersion: 1,
  },
  {
    scenarioId: 'scenario.act6.bowang-route',
    minigameId: 'tactical_lane_defense',
    difficultyPresetId: 'difficulty.standard',
    title: '护住博望侧翼',
    description: '在博望坡公开战中处理一段侧翼异动，结果会作为你的局部战果记入幕记。',
    actId: 'act6.bowang',
    hookId: 'opportunity.act6.handle-anomaly',
    primaryMetricId: 'coordination',
    allowedTags: ['route_preserved', 'signal_clear', 'reserve_called', 'formation_broken'],
    allowedStats: {
      protected_units: { kind: 'integer', min: 0, max: 12 },
      signal_errors: { kind: 'integer', min: 0, max: 6 },
      reserve_called: { kind: 'boolean' },
    },
    outcomeBands: DEFAULT_OUTCOME_BANDS,
    outcomeDeltas: STANDARD_OUTCOME_DELTAS,
    settlementPolicyId: 'settlement.act6.bowang-route.v1',
    settlementVersion: 1,
  },
];

const SCENARIO_BY_ID = new Map(
  SIX_ACT_MINIGAME_SCENARIOS.map((scenario) => [scenario.scenarioId, scenario]),
);

export function campaignMiniGameScenarioFor(
  scenarioId: string,
): CampaignMiniGameScenarioDefinition | null {
  return SCENARIO_BY_ID.get(scenarioId) ?? null;
}
