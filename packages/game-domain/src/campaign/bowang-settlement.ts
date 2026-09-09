import type {
  CampaignEvidenceCategory,
  CampaignEvidenceLevel,
  CampaignMetrics,
  WorldState,
} from '@longzhong/contracts';

export type BowangDutyId =
  | 'duty.act6.signal'
  | 'duty.act6.liaison'
  | 'duty.act6.fire-support'
  | 'duty.act6.local-interception'
  | 'duty.act6.escort';

export interface BowangDutyAssignment {
  readonly dutyId: BowangDutyId;
  readonly basisMetric: keyof CampaignMetrics | null;
  readonly basisValue: number;
  readonly reason: string;
}

const EFFECTIVE_LEVELS = new Set<CampaignEvidenceLevel>([
  'limited_effective',
  'reliable',
  'critical_contribution',
]);

function hasSemanticEvidence(state: WorldState, actId: string, category: CampaignEvidenceCategory) {
  return state.campaign.actionEvidence.some(
    (evidence) =>
      evidence.actId === actId &&
      evidence.category === category &&
      evidence.dutyRelevance !== 'overreach' &&
      EFFECTIVE_LEVELS.has(evidence.level),
  );
}

export function assignBowangDuty(state: WorldState): BowangDutyAssignment {
  const { metrics } = state.campaign;
  const qualified: BowangDutyAssignment[] = [
    ...(metrics.coordination >= 60 &&
    hasSemanticEvidence(state, 'act5.new-command', 'communication')
      ? [
          {
            dutyId: 'duty.act6.signal' as const,
            basisMetric: 'coordination' as const,
            basisValue: metrics.coordination,
            reason: '协同已达委派要求，第五幕也留下了有效的沟通凭据',
          },
        ]
      : []),
    ...(metrics.insight >= 60 && hasSemanticEvidence(state, 'act5.new-command', 'observation')
      ? [
          {
            dutyId: 'duty.act6.liaison' as const,
            basisMetric: 'insight' as const,
            basisValue: metrics.insight,
            reason: '洞察已达委派要求，第五幕也留下了有效的观察记录',
          },
        ]
      : []),
    ...(metrics.execution >= 60 && hasSemanticEvidence(state, 'act5.new-command', 'preparation')
      ? [
          {
            dutyId: 'duty.act6.fire-support' as const,
            basisMetric: 'execution' as const,
            basisValue: metrics.execution,
            reason: '身手已达委派要求，第五幕也留下了有效的备战凭据',
          },
        ]
      : []),
    ...(metrics.integrity >= 60 && hasSemanticEvidence(state, 'act1.xinye-trial', 'restraint')
      ? [
          {
            dutyId: 'duty.act6.local-interception' as const,
            basisMetric: 'integrity' as const,
            basisValue: metrics.integrity,
            reason: '信义已达委派要求，第一幕也留下了克制守礼的凭据',
          },
        ]
      : []),
  ];
  return (
    qualified.reduce<BowangDutyAssignment | null>(
      (best, candidate) =>
        best === null || candidate.basisValue > best.basisValue ? candidate : best,
      null,
    ) ?? {
      dutyId: 'duty.act6.escort',
      basisMetric: null,
      basisValue: 0,
      reason: '凭可靠本领，承担随军护卫',
    }
  );
}

export type BowangDutyResult = 'excellent' | 'success' | 'partial' | 'failed';

export function settleBowangDuty(
  verifiedContributions: readonly [boolean, boolean, boolean],
  usedRemediation: boolean,
): BowangDutyResult {
  const completed = verifiedContributions.filter(Boolean).length;
  if (completed === 3) return usedRemediation ? 'success' : 'excellent';
  if (completed === 2) return 'partial';
  return 'failed';
}

export type BowangLocalCost = 'controlled' | 'losses_intact' | 'obvious_cost' | 'heavy_disorder';

export function bowangLocalCost(metrics: CampaignMetrics): BowangLocalCost {
  const battleMetrics = [metrics.insight, metrics.execution, metrics.coordination];
  if (battleMetrics.every((value) => value >= 80)) return 'controlled';
  if (battleMetrics.every((value) => value >= 65)) return 'losses_intact';
  if (battleMetrics.every((value) => value >= 50)) return 'obvious_cost';
  return 'heavy_disorder';
}
