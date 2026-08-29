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
  type WorldState,
} from '@longzhong/contracts';

const PARTICIPATION_FEEDBACK = {
  evidence_accepted: '这次行动已经记入本幕职责。',
  attempted_no_effect: '你已经作出实际尝试，但这次没有形成可记入职责的结果。',
  expression_only: '这次回应已经被听见，但没有形成需要奖惩的个人职责行动。',
  unclassified_no_effect: '这次互动已经处理，但旧记录没有留下更具体的参与结果。',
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
  const actionEvidence = state.campaign.actionEvidence.find(
    (item) => item.metricEvidenceId === metricEvidenceId,
  );
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.evidenceId === actionEvidence?.evidenceId,
  );
  return resolution === undefined
    ? playerFacingCampaignText(reason, '这次行动已经形成一项职责记录。')
    : playerFacingCampaignResolutionReason(resolution);
}
