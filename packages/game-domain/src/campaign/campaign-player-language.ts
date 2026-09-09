import {
  CAMPAIGN_ACTION_RESOLUTION_STATUSES,
  CAMPAIGN_DUTY_RELEVANCES,
  CAMPAIGN_EVIDENCE_CATEGORIES,
  CAMPAIGN_EVIDENCE_LEVELS,
  CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS,
  CAMPAIGN_EVIDENCE_SOURCE_ROLES,
  CAMPAIGN_PARTICIPATION_OUTCOMES,
  CAMPAIGN_PERSONAL_COST_SEVERITIES,
  type CampaignParticipationOutcome,
} from '@longzhong/contracts';

const PARTICIPATION_RESULT_TEXT: Readonly<Record<CampaignParticipationOutcome, string>> = {
  evidence_accepted: '这次所为已经留下。',
  attempted_no_effect: '你确实出手了，只是这次没有留下成效。',
  expression_only: '你的话有人听见了，却还没成为一件亲自办成的事。',
  unclassified_no_effect: '这次事情已经处理，只是旧记录没有留下更细的经过。',
};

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

function containsInternalCampaignTerm(text: string): boolean {
  return (text.match(/[A-Za-z][A-Za-z0-9_]*/gu) ?? []).some((term) =>
    INTERNAL_CAMPAIGN_TERMS.has(term),
  );
}

export function playerFacingCampaignParticipationReason(
  outcome: CampaignParticipationOutcome,
  acceptedReason: string,
): string {
  return containsInternalCampaignTerm(acceptedReason)
    ? PARTICIPATION_RESULT_TEXT[outcome]
    : acceptedReason;
}
