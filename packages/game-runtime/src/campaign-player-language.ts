import {
  CAMPAIGN_ACTION_RESOLUTION_STATUSES,
  CAMPAIGN_DUTY_RELEVANCES,
  CAMPAIGN_EVIDENCE_CATEGORIES,
  CAMPAIGN_EVIDENCE_LEVELS,
  CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS,
  CAMPAIGN_EVIDENCE_SOURCE_ROLES,
  CAMPAIGN_PARTICIPATION_OUTCOMES,
  CAMPAIGN_PERSONAL_COST_SEVERITIES,
  type CampaignActionResolution,
  type MiniGameOutcome,
  type WorldState,
} from '@longzhong/contracts';

const PARTICIPATION_FEEDBACK = {
  evidence_accepted: '这次所为已经记下。',
  attempted_no_effect: '你确实出手了，只是这次没有留下成效。',
  expression_only: '你的话有人听见了，但还没成为一件亲自办成的事。',
  unclassified_no_effect: '这次事情已经处理，只是旧记录没能留下更细的经过。',
} as const;

const INTERNAL_CAMPAIGN_TERMS = new Set<string>([
  ...CAMPAIGN_ACTION_RESOLUTION_STATUSES,
  ...CAMPAIGN_PARTICIPATION_OUTCOMES,
  ...CAMPAIGN_EVIDENCE_LEVELS,
  ...CAMPAIGN_EVIDENCE_CATEGORIES,
  ...CAMPAIGN_DUTY_RELEVANCES,
  ...CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS,
  ...CAMPAIGN_EVIDENCE_SOURCE_ROLES,
  ...CAMPAIGN_PERSONAL_COST_SEVERITIES,
]);

const MINI_GAME_OUTCOME_LABELS: Record<MiniGameOutcome, string> = {
  excellent: '大捷',
  success: '得胜',
  partial: '虽胜有损',
  failed: '失利',
};

export function campaignMiniGameOutcomeLabel(outcome: MiniGameOutcome): string {
  return MINI_GAME_OUTCOME_LABELS[outcome];
}

export function playerFacingCampaignText(text: string, fallback: string): string {
  const containsInternalTerm = (text.match(/[A-Za-z][A-Za-z0-9_]*/gu) ?? []).some((term) =>
    INTERNAL_CAMPAIGN_TERMS.has(term),
  );
  return containsInternalTerm ? fallback : text;
}

export function playerFacingCampaignResolutionReason(resolution: CampaignActionResolution): string {
  return playerFacingCampaignText(
    resolution.reason,
    PARTICIPATION_FEEDBACK[resolution.participationOutcome],
  );
}

export function playerFacingCampaignMetricReason(
  state: WorldState,
  metricEvidenceId: string,
  reason: string,
): string {
  const miniGameRun = state.campaign.miniGameRuns.find(
    (run) => `metric-evidence.minigame.${run.runId}` === metricEvidenceId,
  );
  if (miniGameRun?.result !== null && miniGameRun?.result !== undefined) {
    return `局部战局${campaignMiniGameOutcomeLabel(miniGameRun.result.outcome)}`;
  }

  const actionEvidence = state.campaign.actionEvidence.find(
    (item) => item.metricEvidenceId === metricEvidenceId,
  );
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.evidenceId === actionEvidence?.evidenceId,
  );
  return resolution === undefined
    ? playerFacingCampaignText(reason, '这次行动已经留下了可查的经过。')
    : playerFacingCampaignResolutionReason(resolution);
}
