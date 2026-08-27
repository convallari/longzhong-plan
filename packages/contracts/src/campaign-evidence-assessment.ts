import type { ActId, CharacterId, DomainEventId, DutyId, RequestId, SceneId } from './ids';
import { parseStableId, stableId } from './ids';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION = 2 as const;
export const CAMPAIGN_EVIDENCE_LEVELS = [
  'minor_failure',
  'clear_failure',
  'severe_failure',
  'limited_effective',
  'reliable',
  'critical_contribution',
] as const;
export const CAMPAIGN_EVIDENCE_CATEGORIES = [
  'observation',
  'communication',
  'preparation',
  'restraint',
  'remediation',
] as const;
export const CAMPAIGN_DUTY_RELEVANCES = ['direct', 'supporting', 'overreach'] as const;
export const CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS = ['player_utterance', 'player_action'] as const;
export const CAMPAIGN_EVIDENCE_SOURCE_ROLES = [
  'context',
  'player_input',
  'interaction_result',
] as const;
export const CAMPAIGN_NO_CLAIM_OUTCOMES = ['expression_only', 'attempted_no_effect'] as const;
export const CAMPAIGN_PERSONAL_COST_SEVERITIES = ['minor', 'meaningful', 'severe'] as const;
const REQUEST_KEYS = [
  'contractVersion',
  'requestId',
  'worldRevision',
  'interactionId',
  'actId',
  'sceneId',
  'subjectEventIds',
  'playerEventId',
  'playerInputKind',
  'interactionResultEventIds',
  'dutyIds',
  'objective',
  'dutyBoundary',
  'visibleSourceEventIds',
  'visibleSources',
  'repairOfRequestId',
] as const;

export type CampaignEvidenceLevel = (typeof CAMPAIGN_EVIDENCE_LEVELS)[number];
export type CampaignEvidenceCategory = (typeof CAMPAIGN_EVIDENCE_CATEGORIES)[number];
export type CampaignDutyRelevance = (typeof CAMPAIGN_DUTY_RELEVANCES)[number];
export type CampaignEvidencePlayerInputKind = (typeof CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS)[number];
export type CampaignEvidenceSourceRole = (typeof CAMPAIGN_EVIDENCE_SOURCE_ROLES)[number];
export type CampaignNoClaimOutcome = (typeof CAMPAIGN_NO_CLAIM_OUTCOMES)[number];
export type CampaignPersonalCostSeverity = (typeof CAMPAIGN_PERSONAL_COST_SEVERITIES)[number];

export interface CampaignEvidenceVisibleSource {
  readonly eventId: DomainEventId;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly role: CampaignEvidenceSourceRole;
  readonly text: string;
}

export interface CampaignEvidenceAssessmentRequest {
  readonly contractVersion: typeof CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly worldRevision: number;
  readonly interactionId: string;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly subjectEventIds: readonly DomainEventId[];
  readonly playerEventId: DomainEventId;
  readonly playerInputKind: CampaignEvidencePlayerInputKind;
  readonly interactionResultEventIds: readonly DomainEventId[];
  readonly dutyIds: readonly DutyId[];
  readonly objective: string;
  readonly dutyBoundary: string;
  readonly visibleSourceEventIds: readonly DomainEventId[];
  readonly visibleSources: readonly CampaignEvidenceVisibleSource[];
  readonly repairOfRequestId: RequestId | null;
}

export interface CampaignEvidenceClaim {
  readonly category: CampaignEvidenceCategory;
  readonly level: CampaignEvidenceLevel;
  readonly dutyRelevance: CampaignDutyRelevance;
  readonly sourceEventIds: readonly DomainEventId[];
  readonly rationale: string;
  readonly remediationNeeded: boolean;
}

export interface CampaignEvidenceAssessmentResponse {
  readonly contractVersion: typeof CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly basedOnRevision: number;
  readonly interactionId: string;
  readonly claims: readonly CampaignEvidenceClaim[];
  readonly noClaimReason: string | null;
  readonly noClaimOutcome: CampaignNoClaimOutcome | null;
  readonly personalCost: CampaignPersonalCost | null;
}

export interface CampaignPersonalCost {
  readonly severity: CampaignPersonalCostSeverity;
  readonly sourceEventIds: readonly DomainEventId[];
  readonly rationale: string;
}

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function stableString(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function eventIds(value: unknown, context: string, minLength = 0): readonly DomainEventId[] {
  const values = readArray(value, context, { minLength, maxLength: 40 }).map((item) =>
    stableId.domainEvent(item),
  );
  unique(values, context);
  return values;
}

function visibleSources(value: unknown, context: string): readonly CampaignEvidenceVisibleSource[] {
  const sources = readArray(value, context, { minLength: 1, maxLength: 40 }).map(
    (item, index): CampaignEvidenceVisibleSource => {
      const sourceContext = `${context}[${index}]`;
      const source = readObject(item, sourceContext);
      assertExactKeys(source, ['eventId', 'actorId', 'role', 'text'], sourceContext);
      const actorId = readString(source.actorId, `${sourceContext}.actorId`, {
        minLength: 1,
        maxLength: 80,
      });
      return {
        eventId: stableId.domainEvent(source.eventId),
        actorId:
          actorId === 'player' || actorId === 'environment' ? actorId : stableId.character(actorId),
        role: readEnum(source.role, CAMPAIGN_EVIDENCE_SOURCE_ROLES, `${sourceContext}.role`),
        text: readString(source.text, `${sourceContext}.text`, {
          minLength: 1,
          maxLength: 3_000,
        }),
      };
    },
  );
  unique(
    sources.map((source) => source.eventId),
    `${context}.eventId`,
  );
  return sources;
}

interface ParsedRequestInteraction {
  readonly subjectEventIds: readonly DomainEventId[];
  readonly playerEventId: DomainEventId;
  readonly playerInputKind: CampaignEvidencePlayerInputKind;
  readonly interactionResultEventIds: readonly DomainEventId[];
}

function parseRequestInteraction(
  object: Record<string, unknown>,
  context: string,
): ParsedRequestInteraction {
  const subjectEventIds = eventIds(object.subjectEventIds, `${context}.subjectEventIds`, 1);
  const playerEventId = stableId.domainEvent(object.playerEventId);
  const playerInputKind = readEnum(
    object.playerInputKind,
    CAMPAIGN_EVIDENCE_PLAYER_INPUT_KINDS,
    `${context}.playerInputKind`,
  );
  const interactionResultEventIds = eventIds(
    object.interactionResultEventIds,
    `${context}.interactionResultEventIds`,
  );
  if (
    !subjectEventIds.includes(playerEventId) ||
    subjectEventIds.length !== interactionResultEventIds.length + 1 ||
    interactionResultEventIds.some(
      (eventId) => eventId === playerEventId || !subjectEventIds.includes(eventId),
    )
  ) {
    throw new TypeError(`${context} subject events must contain one player input and its results`);
  }
  return { subjectEventIds, playerEventId, playerInputKind, interactionResultEventIds };
}

function validateRequestSources(
  sources: readonly CampaignEvidenceVisibleSource[],
  visibleSourceEventIds: readonly DomainEventId[],
  interaction: ParsedRequestInteraction,
  context: string,
): void {
  if (
    sources.length !== visibleSourceEventIds.length ||
    sources.some((source, index) => source.eventId !== visibleSourceEventIds[index])
  ) {
    throw new TypeError(`${context}.visibleSources must match visibleSourceEventIds in order`);
  }
  const visible = new Set(visibleSourceEventIds);
  if (interaction.subjectEventIds.some((eventId) => !visible.has(eventId))) {
    throw new TypeError(`${context} subject events must be visible sources`);
  }
  for (const source of sources) {
    const expectedRole =
      source.eventId === interaction.playerEventId
        ? 'player_input'
        : interaction.interactionResultEventIds.includes(source.eventId)
          ? 'interaction_result'
          : 'context';
    if (source.role !== expectedRole) {
      throw new TypeError(`${context}.visibleSources role does not match interaction structure`);
    }
    if (source.eventId === interaction.playerEventId && source.actorId !== 'player') {
      throw new TypeError(`${context}.playerEventId must reference the player`);
    }
  }
}

export function parseCampaignEvidenceAssessmentRequest(
  value: unknown,
): CampaignEvidenceAssessmentRequest {
  const context = 'CampaignEvidenceAssessmentRequest';
  const object = readObject(value, context);
  assertExactKeys(object, REQUEST_KEYS, context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported CampaignEvidenceAssessmentRequest version: ${version}`);
  }
  const interaction = parseRequestInteraction(object, context);
  const visibleSourceEventIds = eventIds(
    object.visibleSourceEventIds,
    `${context}.visibleSourceEventIds`,
    1,
  );
  const sources = visibleSources(object.visibleSources, `${context}.visibleSources`);
  validateRequestSources(sources, visibleSourceEventIds, interaction, context);
  const dutyIds = readArray(object.dutyIds, `${context}.dutyIds`, {
    minLength: 1,
    maxLength: 12,
  }).map((dutyId) => stableId.duty(dutyId));
  unique(dutyIds, `${context}.dutyIds`);
  return {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    worldRevision: readInteger(object.worldRevision, `${context}.worldRevision`, { min: 0 }),
    interactionId: stableString(object.interactionId, `${context}.interactionId`),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    ...interaction,
    dutyIds,
    objective: readString(object.objective, `${context}.objective`, {
      minLength: 4,
      maxLength: 360,
    }),
    dutyBoundary: readString(object.dutyBoundary, `${context}.dutyBoundary`, {
      minLength: 4,
      maxLength: 360,
    }),
    visibleSourceEventIds,
    visibleSources: sources,
    repairOfRequestId:
      object.repairOfRequestId === null ? null : stableId.request(object.repairOfRequestId),
  };
}

function validateAssessmentSources(
  request: CampaignEvidenceAssessmentRequest,
  sourceEventIds: readonly DomainEventId[],
  context: string,
  requireInteractionResult: boolean,
): void {
  const visible = new Set(request.visibleSourceEventIds);
  if (sourceEventIds.some((eventId) => !visible.has(eventId))) {
    throw new TypeError(`${context} cites a non-visible source`);
  }
  if (!sourceEventIds.includes(request.playerEventId)) {
    throw new TypeError(`${context} must cite the player input`);
  }
  if (
    requireInteractionResult &&
    !sourceEventIds.some((eventId) => request.interactionResultEventIds.includes(eventId))
  ) {
    throw new TypeError(`${context} must cite an interaction result`);
  }
}

function assessmentClaims(
  request: CampaignEvidenceAssessmentRequest,
  value: unknown,
): readonly CampaignEvidenceClaim[] {
  const context = 'CampaignEvidenceAssessmentResponse.claims';
  return readArray(value, context, { maxLength: 1 }).map((item, index): CampaignEvidenceClaim => {
    const claimContext = `${context}[${index}]`;
    const claim = readObject(item, claimContext);
    assertExactKeys(
      claim,
      ['category', 'level', 'dutyRelevance', 'sourceEventIds', 'rationale', 'remediationNeeded'],
      claimContext,
    );
    const category = readEnum(
      claim.category,
      CAMPAIGN_EVIDENCE_CATEGORIES,
      `${claimContext}.category`,
    );
    const level = readEnum(claim.level, CAMPAIGN_EVIDENCE_LEVELS, `${claimContext}.level`);
    const dutyRelevance = readEnum(
      claim.dutyRelevance,
      CAMPAIGN_DUTY_RELEVANCES,
      `${claimContext}.dutyRelevance`,
    );
    const sourceEventIds = eventIds(claim.sourceEventIds, `${claimContext}.sourceEventIds`, 1);
    validateAssessmentSources(
      request,
      sourceEventIds,
      claimContext,
      request.playerInputKind === 'player_action',
    );
    if (level === 'critical_contribution' && sourceEventIds.length < 2) {
      throw new TypeError(`${claimContext} critical contribution requires multiple sources`);
    }
    const failure = level.endsWith('_failure');
    const remediationNeeded = claim.remediationNeeded === true;
    if (typeof claim.remediationNeeded !== 'boolean') {
      throw new TypeError(`${claimContext}.remediationNeeded must be a boolean`);
    }
    if (!failure && dutyRelevance === 'overreach') {
      throw new TypeError(`${claimContext} overreach cannot be effective evidence`);
    }
    if (failure !== remediationNeeded) {
      throw new TypeError(`${claimContext}.remediationNeeded must match failure evidence`);
    }
    if (category === 'remediation' && request.repairOfRequestId === null) {
      throw new TypeError(
        `${claimContext} remediation must reference prior failure evidence through repairOfRequestId`,
      );
    }
    return {
      category,
      level,
      dutyRelevance,
      sourceEventIds,
      rationale: readString(claim.rationale, `${claimContext}.rationale`, {
        minLength: 4,
        maxLength: 360,
      }),
      remediationNeeded,
    };
  });
}

function assessmentPersonalCost(
  request: CampaignEvidenceAssessmentRequest,
  value: unknown,
): CampaignPersonalCost | null {
  if (value === null) return null;
  const context = 'CampaignEvidenceAssessmentResponse.personalCost';
  const object = readObject(value, context);
  assertExactKeys(object, ['severity', 'sourceEventIds', 'rationale'], context);
  const sourceEventIds = eventIds(object.sourceEventIds, `${context}.sourceEventIds`, 2);
  validateAssessmentSources(request, sourceEventIds, context, true);
  return {
    severity: readEnum(object.severity, CAMPAIGN_PERSONAL_COST_SEVERITIES, `${context}.severity`),
    sourceEventIds,
    rationale: readString(object.rationale, `${context}.rationale`, {
      minLength: 4,
      maxLength: 360,
    }),
  };
}

export function parseCampaignEvidenceAssessmentResponse(
  request: CampaignEvidenceAssessmentRequest,
  value: unknown,
): CampaignEvidenceAssessmentResponse {
  const context = 'CampaignEvidenceAssessmentResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'basedOnRevision',
      'interactionId',
      'claims',
      'noClaimReason',
      'noClaimOutcome',
      'personalCost',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported CampaignEvidenceAssessmentResponse version: ${version}`);
  }
  const requestId = stableId.request(object.requestId);
  if (requestId !== request.requestId) throw new TypeError(`${context}.requestId does not match`);
  const basedOnRevision = readInteger(object.basedOnRevision, `${context}.basedOnRevision`, {
    min: 0,
  });
  if (basedOnRevision !== request.worldRevision) {
    throw new TypeError(`${context}.basedOnRevision does not match`);
  }
  const interactionId = stableString(object.interactionId, `${context}.interactionId`);
  if (interactionId !== request.interactionId) {
    throw new TypeError(`${context}.interactionId does not match`);
  }
  const claims = assessmentClaims(request, object.claims);
  const noClaimReason =
    object.noClaimReason === null
      ? null
      : readString(object.noClaimReason, `${context}.noClaimReason`, {
          minLength: 2,
          maxLength: 360,
        });
  const noClaimOutcome =
    object.noClaimOutcome === null
      ? null
      : readEnum(object.noClaimOutcome, CAMPAIGN_NO_CLAIM_OUTCOMES, `${context}.noClaimOutcome`);
  if (
    (claims.length === 0) !== (noClaimReason !== null) ||
    (claims.length === 0) !== (noClaimOutcome !== null)
  ) {
    throw new TypeError(`${context} no-claim fields must exist only when there is no claim`);
  }
  if (
    claims.length === 0 &&
    request.playerInputKind === 'player_action' &&
    noClaimOutcome !== 'attempted_no_effect'
  ) {
    throw new TypeError(
      `${context}.noClaimOutcome must preserve an explicit player action attempt`,
    );
  }
  const personalCost = assessmentPersonalCost(request, object.personalCost);
  return {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId,
    basedOnRevision,
    interactionId,
    claims,
    noClaimReason,
    noClaimOutcome,
    personalCost,
  };
}
