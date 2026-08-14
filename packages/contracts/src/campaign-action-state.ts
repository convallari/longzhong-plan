import type {
  CampaignDutyRelevance,
  CampaignEvidenceCategory,
  CampaignEvidenceLevel,
} from './campaign-evidence-assessment';
import {
  CAMPAIGN_DUTY_RELEVANCES,
  CAMPAIGN_EVIDENCE_CATEGORIES,
  CAMPAIGN_EVIDENCE_LEVELS,
} from './campaign-evidence-assessment';
import type { ActId, DomainEventId, RequestId } from './ids';
import { parseStableId, stableId } from './ids';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';
import type { WorldEvent } from './world';

export const CAMPAIGN_ACTION_RESOLUTION_STATUSES = ['accepted', 'no_effect'] as const;
export type CampaignActionResolutionStatus = (typeof CAMPAIGN_ACTION_RESOLUTION_STATUSES)[number];

export interface CampaignActionEvidence {
  readonly evidenceId: string;
  readonly actId: ActId;
  readonly opportunityId: string;
  readonly interactionId: string;
  readonly category: CampaignEvidenceCategory;
  readonly level: CampaignEvidenceLevel;
  readonly dutyRelevance: CampaignDutyRelevance;
  readonly sourceEventIds: readonly DomainEventId[];
  readonly resultEventId: DomainEventId;
  readonly metricEvidenceId: string;
  readonly rationale: string;
  readonly remediationNeeded: boolean;
}

export interface CampaignActionResolution {
  readonly resolutionId: string;
  readonly actId: ActId;
  readonly opportunityId: string;
  readonly interactionId: string;
  readonly requestId: RequestId;
  readonly status: CampaignActionResolutionStatus;
  readonly subjectEventIds: readonly DomainEventId[];
  readonly resultEventId: DomainEventId;
  readonly evidenceId: string | null;
  readonly reason: string;
  readonly resolvedAtRevision: number;
}

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function stableString(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function eventIds(value: unknown, context: string): readonly DomainEventId[] {
  const values = readArray(value, context, { minLength: 1, maxLength: 40 }).map((item) =>
    stableId.domainEvent(item),
  );
  unique(values, context);
  return values;
}

export function parseCampaignActionEvidence(value: unknown): readonly CampaignActionEvidence[] {
  const context = 'WorldState.campaign.actionEvidence';
  const entries = readArray(value, context, { maxLength: 2_000 }).map(
    (item, index): CampaignActionEvidence => {
      const entryContext = `${context}[${index}]`;
      const object = readObject(item, entryContext);
      assertExactKeys(
        object,
        [
          'evidenceId',
          'actId',
          'opportunityId',
          'interactionId',
          'category',
          'level',
          'dutyRelevance',
          'sourceEventIds',
          'resultEventId',
          'metricEvidenceId',
          'rationale',
          'remediationNeeded',
        ],
        entryContext,
      );
      return {
        evidenceId: stableString(object.evidenceId, `${entryContext}.evidenceId`),
        actId: stableId.act(object.actId),
        opportunityId: stableString(object.opportunityId, `${entryContext}.opportunityId`),
        interactionId: stableString(object.interactionId, `${entryContext}.interactionId`),
        category: readEnum(
          object.category,
          CAMPAIGN_EVIDENCE_CATEGORIES,
          `${entryContext}.category`,
        ),
        level: readEnum(object.level, CAMPAIGN_EVIDENCE_LEVELS, `${entryContext}.level`),
        dutyRelevance: readEnum(
          object.dutyRelevance,
          CAMPAIGN_DUTY_RELEVANCES,
          `${entryContext}.dutyRelevance`,
        ),
        sourceEventIds: eventIds(object.sourceEventIds, `${entryContext}.sourceEventIds`),
        resultEventId: stableId.domainEvent(object.resultEventId),
        metricEvidenceId: stableString(object.metricEvidenceId, `${entryContext}.metricEvidenceId`),
        rationale: readString(object.rationale, `${entryContext}.rationale`, {
          minLength: 2,
          maxLength: 360,
        }),
        remediationNeeded: readBoolean(
          object.remediationNeeded,
          `${entryContext}.remediationNeeded`,
        ),
      };
    },
  );
  unique(
    entries.map((entry) => entry.evidenceId),
    `${context} evidenceId`,
  );
  unique(
    entries.map((entry) => entry.metricEvidenceId),
    `${context} metricEvidenceId`,
  );
  return entries;
}

export function parseCampaignActionResolutions(
  value: unknown,
): readonly CampaignActionResolution[] {
  const context = 'WorldState.campaign.actionResolutions';
  const entries = readArray(value, context, { maxLength: 2_000 }).map(
    (item, index): CampaignActionResolution => {
      const entryContext = `${context}[${index}]`;
      const object = readObject(item, entryContext);
      assertExactKeys(
        object,
        [
          'resolutionId',
          'actId',
          'opportunityId',
          'interactionId',
          'requestId',
          'status',
          'subjectEventIds',
          'resultEventId',
          'evidenceId',
          'reason',
          'resolvedAtRevision',
        ],
        entryContext,
      );
      const status = readEnum(
        object.status,
        CAMPAIGN_ACTION_RESOLUTION_STATUSES,
        `${entryContext}.status`,
      );
      const evidenceId =
        object.evidenceId === null
          ? null
          : stableString(object.evidenceId, `${entryContext}.evidenceId`);
      if ((status === 'accepted') !== (evidenceId !== null)) {
        throw new TypeError(`${entryContext}.evidenceId must match its resolution status`);
      }
      return {
        resolutionId: stableString(object.resolutionId, `${entryContext}.resolutionId`),
        actId: stableId.act(object.actId),
        opportunityId: stableString(object.opportunityId, `${entryContext}.opportunityId`),
        interactionId: stableString(object.interactionId, `${entryContext}.interactionId`),
        requestId: stableId.request(object.requestId),
        status,
        subjectEventIds: eventIds(object.subjectEventIds, `${entryContext}.subjectEventIds`),
        resultEventId: stableId.domainEvent(object.resultEventId),
        evidenceId,
        reason: readString(object.reason, `${entryContext}.reason`, {
          minLength: 2,
          maxLength: 360,
        }),
        resolvedAtRevision: readInteger(
          object.resolvedAtRevision,
          `${entryContext}.resolvedAtRevision`,
          { min: 1 },
        ),
      };
    },
  );
  unique(
    entries.map((entry) => entry.resolutionId),
    `${context} resolutionId`,
  );
  unique(
    entries.map((entry) => entry.interactionId),
    `${context} interactionId`,
  );
  return entries;
}

export function validateCampaignActionReferences(
  evidence: readonly CampaignActionEvidence[],
  resolutions: readonly CampaignActionResolution[],
  events: readonly WorldEvent[],
  metricEvidenceIds: ReadonlySet<string>,
): void {
  const byEvent = new Map(events.map((event) => [event.eventId, event]));
  const byEvidence = new Map(evidence.map((entry) => [entry.evidenceId, entry]));
  const requirePublicEvent = (eventId: DomainEventId) => {
    const event = byEvent.get(eventId);
    if (event === undefined)
      throw new TypeError('Campaign action evidence references an unknown event');
    if (event.visibility === 'reader_interlude') {
      throw new TypeError('Campaign action evidence cannot cite a reader interlude');
    }
  };
  for (const entry of evidence) {
    entry.sourceEventIds.forEach(requirePublicEvent);
    requirePublicEvent(entry.resultEventId);
    if (!metricEvidenceIds.has(entry.metricEvidenceId)) {
      throw new TypeError('Campaign action evidence references unknown metric evidence');
    }
  }
  for (const resolution of resolutions) {
    resolution.subjectEventIds.forEach(requirePublicEvent);
    requirePublicEvent(resolution.resultEventId);
    if (resolution.evidenceId === null) continue;
    const entry = byEvidence.get(resolution.evidenceId);
    if (entry === undefined || entry.interactionId !== resolution.interactionId) {
      throw new TypeError('Campaign action resolution references invalid evidence');
    }
  }
}
