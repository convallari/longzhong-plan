import type { ActId, CharacterId, DomainEventId, DutyId } from './ids';
import { stableId, parseStableId } from './ids';
import {
  NARRATIVE_FACT_CATEGORIES,
  type NarrativeFactCategory,
  type NarrativeSummaryFact,
} from './narrative-summary';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';
import { WORLD_KNOWLEDGE_SOURCE_KINDS, type WorldEvent, type WorldKnowledgeState } from './world';
import {
  parseCampaignActionEvidence,
  parseCampaignActionResolutions,
  validateCampaignActionReferences,
  type CampaignActionEvidence,
  type CampaignActionResolution,
} from './campaign-action-state';

export const CAMPAIGN_METRIC_IDS = [
  'intelligence',
  'coordination',
  'readiness',
  'standing',
] as const;
export const CAMPAIGN_METRIC_DELTAS = [-8, -5, -3, 3, 5, 8] as const;
export const NARRATIVE_GENERATION_STATUSES = ['pending', 'ready', 'failed'] as const;
export const CAMPAIGN_COMPLETION_STATUSES = ['playing', 'biography_pending', 'completed'] as const;

export type CampaignMetricId = (typeof CAMPAIGN_METRIC_IDS)[number];
export type CampaignMetricDelta = (typeof CAMPAIGN_METRIC_DELTAS)[number];
export type NarrativeGenerationStatus = (typeof NARRATIVE_GENERATION_STATUSES)[number];
export type CampaignCompletionStatus = (typeof CAMPAIGN_COMPLETION_STATUSES)[number];

export type CampaignMetrics = Readonly<Record<CampaignMetricId, number>>;

export interface CampaignMetricEvidence {
  readonly evidenceId: string;
  readonly metricId: CampaignMetricId;
  readonly actId: ActId;
  readonly sourceEventId: DomainEventId;
  readonly delta: CampaignMetricDelta;
  readonly reason: string;
  readonly resultingValue: number;
}

export interface ActSummaryState {
  readonly actId: ActId;
  readonly startedAtMs: number;
  readonly completedAtMs: number;
  readonly facts: readonly NarrativeSummaryFact[];
  readonly status: NarrativeGenerationStatus;
  readonly text: string | null;
  readonly citedSourceIds: readonly string[];
}

export interface BiographyState {
  readonly status: NarrativeGenerationStatus;
  readonly text: string | null;
  readonly citedSourceIds: readonly string[];
}

export interface CampaignPendingPlayerResponse {
  readonly requestedByCharacterId: CharacterId;
  readonly sourceEventId: DomainEventId;
  readonly expectation: 'requested' | 'duty_required';
  readonly opportunityId: string;
  readonly dutyId: DutyId | null;
}

export interface WorldCampaignState {
  readonly metrics: CampaignMetrics;
  readonly metricEvidence: readonly CampaignMetricEvidence[];
  readonly playerKnowledge: readonly WorldKnowledgeState[];
  readonly actionEvidence: readonly CampaignActionEvidence[];
  readonly actionResolutions: readonly CampaignActionResolution[];
  readonly pendingPlayerResponse: CampaignPendingPlayerResponse | null;
  readonly playerSilenceCount: number;
  readonly timedOutDutyOpportunityIds: readonly string[];
  readonly completedOpportunityIds: readonly string[];
  readonly actStartedAtMs: number;
  readonly crossActDutyIds: readonly DutyId[];
  readonly actSummaries: readonly ActSummaryState[];
  readonly biography: BiographyState;
  readonly completionStatus: CampaignCompletionStatus;
}

export function initialWorldCampaignState(actStartedAtMs = 0): WorldCampaignState {
  return {
    metrics: { intelligence: 50, coordination: 50, readiness: 50, standing: 50 },
    metricEvidence: [],
    playerKnowledge: [],
    actionEvidence: [],
    actionResolutions: [],
    pendingPlayerResponse: null,
    playerSilenceCount: 0,
    timedOutDutyOpportunityIds: [],
    completedOpportunityIds: [],
    actStartedAtMs,
    crossActDutyIds: [],
    actSummaries: [],
    biography: { status: 'pending', text: null, citedSourceIds: [] },
    completionStatus: 'playing',
  };
}

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function sourceId(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function parseFacts(value: unknown, context: string): readonly NarrativeSummaryFact[] {
  const facts = readArray(value, `${context}.facts`, { minLength: 1, maxLength: 100 }).map(
    (item, index): NarrativeSummaryFact => {
      const factContext = `${context}.facts[${index}]`;
      const object = readObject(item, factContext);
      assertExactKeys(object, ['sourceId', 'category', 'text', 'required'], factContext);
      return {
        sourceId: sourceId(object.sourceId, `${factContext}.sourceId`),
        category: readEnum(object.category, NARRATIVE_FACT_CATEGORIES, `${factContext}.category`),
        text: readString(object.text, `${factContext}.text`, { minLength: 1, maxLength: 360 }),
        required:
          object.required === true
            ? true
            : object.required === false
              ? false
              : (() => {
                  throw new TypeError(`${factContext}.required must be a boolean`);
                })(),
      };
    },
  );
  unique(
    facts.map((fact) => fact.sourceId),
    `${context}.facts sourceId`,
  );
  return facts;
}

function parseCitations(value: unknown, context: string, facts: readonly NarrativeSummaryFact[]) {
  const citations = readArray(value, `${context}.citedSourceIds`, { maxLength: facts.length }).map(
    (item, index) => sourceId(item, `${context}.citedSourceIds[${index}]`),
  );
  unique(citations, `${context}.citedSourceIds`);
  const offered = new Set(facts.map((fact) => fact.sourceId));
  if (citations.some((citation) => !offered.has(citation))) {
    throw new TypeError(`${context} cites an unknown source`);
  }
  return citations;
}

function parseSummary(value: unknown, index: number): ActSummaryState {
  const context = `WorldState.campaign.actSummaries[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['actId', 'startedAtMs', 'completedAtMs', 'facts', 'status', 'text', 'citedSourceIds'],
    context,
  );
  const startedAtMs = readInteger(object.startedAtMs, `${context}.startedAtMs`, { min: 0 });
  const completedAtMs = readInteger(object.completedAtMs, `${context}.completedAtMs`, {
    min: startedAtMs,
  });
  const facts = parseFacts(object.facts, context);
  const status = readEnum(object.status, NARRATIVE_GENERATION_STATUSES, `${context}.status`);
  const text =
    object.text === null
      ? null
      : readString(object.text, `${context}.text`, { minLength: 100, maxLength: 180 });
  if ((status === 'ready') !== (text !== null)) {
    throw new TypeError(`${context}.text must exist only when the recap is ready`);
  }
  const citations = parseCitations(object.citedSourceIds, context, facts);
  const cited = new Set(citations);
  if (status === 'ready' && facts.some((fact) => fact.required && !cited.has(fact.sourceId))) {
    throw new TypeError(`${context} omits a required source`);
  }
  return {
    actId: stableId.act(object.actId),
    startedAtMs,
    completedAtMs,
    facts,
    status,
    text,
    citedSourceIds: citations,
  };
}

function parseBiography(value: unknown): BiographyState {
  const context = 'WorldState.campaign.biography';
  const object = readObject(value, context);
  assertExactKeys(object, ['status', 'text', 'citedSourceIds'], context);
  const status = readEnum(object.status, NARRATIVE_GENERATION_STATUSES, `${context}.status`);
  const text =
    object.text === null
      ? null
      : readString(object.text, `${context}.text`, { minLength: 700, maxLength: 1_000 });
  if ((status === 'ready') !== (text !== null)) {
    throw new TypeError(`${context}.text must exist only when the biography is ready`);
  }
  const citations = readArray(object.citedSourceIds, `${context}.citedSourceIds`, {
    maxLength: 600,
  }).map((item, index) => sourceId(item, `${context}.citedSourceIds[${index}]`));
  unique(citations, `${context}.citedSourceIds`);
  if (status !== 'ready' && citations.length > 0) {
    throw new TypeError(`${context} citations must exist only when the biography is ready`);
  }
  return { status, text, citedSourceIds: citations };
}

function parseMetrics(value: unknown): CampaignMetrics {
  const context = 'WorldState.campaign.metrics';
  const object = readObject(value, context);
  assertExactKeys(object, CAMPAIGN_METRIC_IDS, context);
  return Object.fromEntries(
    CAMPAIGN_METRIC_IDS.map((metricId) => [
      metricId,
      readInteger(object[metricId], `${context}.${metricId}`, { min: 0, max: 100 }),
    ]),
  ) as unknown as CampaignMetrics;
}

function parseMetricEvidence(value: unknown): readonly CampaignMetricEvidence[] {
  const context = 'WorldState.campaign.metricEvidence';
  const entries = readArray(value, context, { maxLength: 10_000 }).map(
    (item, index): CampaignMetricEvidence => {
      const entryContext = `${context}[${index}]`;
      const object = readObject(item, entryContext);
      assertExactKeys(
        object,
        ['evidenceId', 'metricId', 'actId', 'sourceEventId', 'delta', 'reason', 'resultingValue'],
        entryContext,
      );
      const delta = readInteger(object.delta, `${entryContext}.delta`);
      if (!(CAMPAIGN_METRIC_DELTAS as readonly number[]).includes(delta)) {
        throw new RangeError(`${entryContext}.delta must use ±3, ±5 or ±8`);
      }
      return {
        evidenceId: sourceId(object.evidenceId, `${entryContext}.evidenceId`),
        metricId: readEnum(object.metricId, CAMPAIGN_METRIC_IDS, `${entryContext}.metricId`),
        actId: stableId.act(object.actId),
        sourceEventId: stableId.domainEvent(object.sourceEventId),
        delta: delta as CampaignMetricDelta,
        reason: readString(object.reason, `${entryContext}.reason`, {
          minLength: 1,
          maxLength: 180,
        }),
        resultingValue: readInteger(object.resultingValue, `${entryContext}.resultingValue`, {
          min: 0,
          max: 100,
        }),
      };
    },
  );
  unique(
    entries.map((entry) => entry.evidenceId),
    `${context} evidenceId`,
  );
  return entries;
}

function validateMetricEvidenceChain(
  metrics: CampaignMetrics,
  entries: readonly CampaignMetricEvidence[],
): void {
  const running: Record<CampaignMetricId, number> = {
    intelligence: 50,
    coordination: 50,
    readiness: 50,
    standing: 50,
  };
  const standingActs = new Set<string>();
  for (const entry of entries) {
    const expected = Math.max(0, Math.min(100, running[entry.metricId] + entry.delta));
    if (entry.resultingValue !== expected) {
      throw new TypeError('WorldState campaign metric evidence has an invalid resulting value');
    }
    running[entry.metricId] = expected;
    if (entry.metricId !== 'standing') continue;
    if (standingActs.has(entry.actId)) {
      throw new TypeError('WorldState campaign standing can be settled only once per act');
    }
    standingActs.add(entry.actId);
  }
  if (CAMPAIGN_METRIC_IDS.some((metricId) => metrics[metricId] !== running[metricId])) {
    throw new TypeError('WorldState campaign metrics do not match their evidence chain');
  }
}

function validateNarrativeState(
  summaries: readonly ActSummaryState[],
  biography: BiographyState,
  completionStatus: CampaignCompletionStatus,
): void {
  const allFacts = summaries.flatMap((summary) => summary.facts);
  unique(
    allFacts.map((fact) => fact.sourceId),
    'WorldState.campaign narrative fact sourceId',
  );
  for (const summary of summaries) {
    if (summary.status !== 'ready' && summary.citedSourceIds.length > 0) {
      throw new TypeError('WorldState campaign recap citations require ready prose');
    }
  }
  if (biography.status === 'ready') {
    if (summaries.length !== 6 || summaries.some((summary) => summary.status !== 'ready')) {
      throw new TypeError('WorldState campaign biography requires six ready act recaps');
    }
    const offered = new Set(allFacts.map((fact) => fact.sourceId));
    if (biography.citedSourceIds.some((citation) => !offered.has(citation))) {
      throw new TypeError('WorldState campaign biography cites an unknown source');
    }
    const cited = new Set(biography.citedSourceIds);
    if (allFacts.some((fact) => fact.required && !cited.has(fact.sourceId))) {
      throw new TypeError('WorldState campaign biography omits a required source');
    }
  }
  if ((completionStatus === 'completed') !== (biography.status === 'ready')) {
    throw new TypeError('WorldState campaign completion must match biography readiness');
  }
  if (completionStatus === 'biography_pending' && summaries.length !== 6) {
    throw new TypeError(
      'WorldState campaign biography cannot be pending before all six acts settle',
    );
  }
}

function parsePlayerKnowledge(value: unknown): readonly WorldKnowledgeState[] {
  const context = 'WorldState.campaign.playerKnowledge';
  const entries = readArray(value, context, { maxLength: 1_000 }).map((item, index) => {
    const entryContext = `${context}[${index}]`;
    const object = readObject(item, entryContext);
    assertExactKeys(object, ['knowledgeId', 'factId', 'sourceKind', 'sourceEventId'], entryContext);
    return {
      knowledgeId: sourceId(object.knowledgeId, `${entryContext}.knowledgeId`),
      factId: sourceId(object.factId, `${entryContext}.factId`),
      sourceKind: readEnum(
        object.sourceKind,
        WORLD_KNOWLEDGE_SOURCE_KINDS,
        `${entryContext}.sourceKind`,
      ),
      sourceEventId:
        object.sourceEventId === null ? null : stableId.domainEvent(object.sourceEventId),
    };
  });
  unique(
    entries.map((entry) => entry.knowledgeId),
    `${context} knowledgeId`,
  );
  return entries;
}

function parsePendingPlayerResponse(value: unknown): CampaignPendingPlayerResponse | null {
  if (value === undefined || value === null) return null;
  const context = 'WorldState.campaign.pendingPlayerResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['requestedByCharacterId', 'sourceEventId', 'expectation', 'opportunityId', 'dutyId'],
    context,
  );
  const expectation = readEnum(
    object.expectation,
    ['requested', 'duty_required'] as const,
    `${context}.expectation`,
  );
  const dutyId = object.dutyId === null ? null : stableId.duty(object.dutyId);
  if ((expectation === 'duty_required') !== (dutyId !== null)) {
    throw new TypeError(`${context}.dutyId must exist only for a duty-required response`);
  }
  return {
    requestedByCharacterId: stableId.character(object.requestedByCharacterId),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    expectation,
    opportunityId: sourceId(object.opportunityId, `${context}.opportunityId`),
    dutyId,
  };
}

export function parseWorldCampaignState(value: unknown): WorldCampaignState {
  const context = 'WorldState.campaign';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'metrics',
      'metricEvidence',
      'playerKnowledge',
      'actionEvidence',
      'actionResolutions',
      'pendingPlayerResponse',
      'playerSilenceCount',
      'timedOutDutyOpportunityIds',
      'completedOpportunityIds',
      'actStartedAtMs',
      'crossActDutyIds',
      'actSummaries',
      'biography',
      'completionStatus',
    ],
    context,
  );
  const summaries = readArray(object.actSummaries, `${context}.actSummaries`, {
    maxLength: 6,
  }).map(parseSummary);
  unique(
    summaries.map((summary) => summary.actId),
    `${context}.actSummaries actId`,
  );
  const duties = readArray(object.crossActDutyIds, `${context}.crossActDutyIds`, {
    maxLength: 100,
  }).map((item) => stableId.duty(item));
  unique(duties, `${context}.crossActDutyIds`);
  const metrics = parseMetrics(object.metrics);
  const metricEvidence = parseMetricEvidence(object.metricEvidence);
  const actionEvidence = parseCampaignActionEvidence(object.actionEvidence);
  const actionResolutions = parseCampaignActionResolutions(object.actionResolutions);
  const timedOutDutyOpportunityIds =
    object.timedOutDutyOpportunityIds === undefined
      ? []
      : readArray(object.timedOutDutyOpportunityIds, `${context}.timedOutDutyOpportunityIds`, {
          maxLength: 100,
        }).map((item, index) => sourceId(item, `${context}.timedOutDutyOpportunityIds[${index}]`));
  unique(timedOutDutyOpportunityIds, `${context}.timedOutDutyOpportunityIds`);
  const completedOpportunityIds =
    object.completedOpportunityIds === undefined
      ? []
      : readArray(object.completedOpportunityIds, `${context}.completedOpportunityIds`, {
          maxLength: 1_000,
        }).map((item, index) => sourceId(item, `${context}.completedOpportunityIds[${index}]`));
  unique(completedOpportunityIds, `${context}.completedOpportunityIds`);
  const biography = parseBiography(object.biography);
  const completionStatus = readEnum(
    object.completionStatus,
    CAMPAIGN_COMPLETION_STATUSES,
    `${context}.completionStatus`,
  );
  validateMetricEvidenceChain(metrics, metricEvidence);
  validateNarrativeState(summaries, biography, completionStatus);
  return {
    metrics,
    metricEvidence,
    playerKnowledge: parsePlayerKnowledge(object.playerKnowledge),
    actionEvidence,
    actionResolutions,
    pendingPlayerResponse: parsePendingPlayerResponse(object.pendingPlayerResponse),
    playerSilenceCount:
      object.playerSilenceCount === undefined
        ? 0
        : readInteger(object.playerSilenceCount, `${context}.playerSilenceCount`, { min: 0 }),
    timedOutDutyOpportunityIds,
    completedOpportunityIds,
    actStartedAtMs: readInteger(object.actStartedAtMs, `${context}.actStartedAtMs`, { min: 0 }),
    crossActDutyIds: duties,
    actSummaries: summaries,
    biography,
    completionStatus,
  };
}

export function validateWorldCampaignReferences(
  campaign: WorldCampaignState,
  events: readonly WorldEvent[],
  factIds: ReadonlySet<string>,
): void {
  const byEvent = new Map(events.map((event) => [event.eventId, event]));
  if (campaign.pendingPlayerResponse !== null) {
    const pending = campaign.pendingPlayerResponse;
    const event = byEvent.get(pending.sourceEventId);
    if (
      event === undefined ||
      event.actorId !== pending.requestedByCharacterId ||
      !event.beats.some(
        (beat) => beat.kind === 'dialogue' && beat.addressedCharacterIds.includes('player'),
      )
    ) {
      throw new TypeError('WorldState pending player response does not match its source event');
    }
  }
  for (const evidence of campaign.metricEvidence) {
    const event = byEvent.get(evidence.sourceEventId);
    if (event === undefined) {
      throw new TypeError('WorldState campaign metric evidence references an unknown event');
    }
    if (event.visibility === 'reader_interlude') {
      throw new TypeError(
        'WorldState campaign metric evidence cannot come from a reader interlude',
      );
    }
  }
  for (const knowledge of campaign.playerKnowledge) {
    if (!factIds.has(knowledge.factId)) {
      throw new TypeError('WorldState player knowledge references an unknown fact');
    }
    if (knowledge.sourceEventId === null) continue;
    const event = byEvent.get(knowledge.sourceEventId);
    if (event === undefined)
      throw new TypeError('WorldState player knowledge references an unknown event');
    if (event.visibility === 'reader_interlude') {
      throw new TypeError('WorldState player knowledge cannot be sourced from a reader interlude');
    }
  }
  validateCampaignActionReferences(
    campaign.actionEvidence,
    campaign.actionResolutions,
    events,
    new Set(campaign.metricEvidence.map((entry) => entry.evidenceId)),
  );
}

export type { NarrativeFactCategory };
