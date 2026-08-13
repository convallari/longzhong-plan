import { parseStableId, stableId } from './ids';
import {
  WORLD_CHARACTER_MEMORY_DEPTHS,
  WORLD_COMMITMENT_STATUSES,
  WORLD_INTENTION_STATUSES,
  WORLD_INTENTION_URGENCIES,
  WORLD_KNOWLEDGE_SOURCE_KINDS,
  WORLD_MATTER_STATUSES,
  WORLD_RELATIONSHIP_ATTITUDES,
  WORLD_TRUST_EVIDENCE_KINDS,
  type WorldBeliefState,
  type WorldCharacterState,
  type WorldCommitmentState,
  type WorldIntentionState,
  type WorldKnowledgeState,
  type WorldRelationshipState,
  type WorldTrustEvidence,
  type WorldUnresolvedMatterState,
} from './world';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function eventIds(value: unknown, context: string, maxLength = 200) {
  const values = readArray(value, context, { maxLength }).map((item) => id(item, context));
  unique(values, context);
  return values.map(stableId.domainEvent);
}

function nullableEventId(value: unknown) {
  return value === null ? null : stableId.domainEvent(value);
}

function parseBelief(value: unknown, context: string): WorldBeliefState {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'beliefId',
      'proposition',
      'confidence',
      'evidenceEventIds',
      'contradictionEventIds',
      'updatedRevision',
    ],
    context,
  );
  return {
    beliefId: id(object.beliefId, `${context}.beliefId`),
    proposition: readString(object.proposition, `${context}.proposition`, {
      minLength: 1,
      maxLength: 400,
    }),
    confidence: readInteger(object.confidence, `${context}.confidence`, { min: 0, max: 100 }),
    evidenceEventIds: eventIds(object.evidenceEventIds, `${context}.evidenceEventIds`),
    contradictionEventIds: eventIds(
      object.contradictionEventIds,
      `${context}.contradictionEventIds`,
    ),
    updatedRevision: readInteger(object.updatedRevision, `${context}.updatedRevision`, { min: 0 }),
  };
}

function parseTrustEvidence(value: unknown, context: string): WorldTrustEvidence {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['evidenceId', 'kind', 'sourceEventId', 'summary', 'delta', 'resultingTrust'],
    context,
  );
  return {
    evidenceId: id(object.evidenceId, `${context}.evidenceId`),
    kind: readEnum(object.kind, WORLD_TRUST_EVIDENCE_KINDS, `${context}.kind`),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    delta: readInteger(object.delta, `${context}.delta`, { min: -10, max: 10 }),
    resultingTrust: readInteger(object.resultingTrust, `${context}.resultingTrust`, {
      min: 0,
      max: 100,
    }),
  };
}

function parseKnowledge(value: unknown, context: string): WorldKnowledgeState {
  const object = readObject(value, context);
  assertExactKeys(object, ['knowledgeId', 'factId', 'sourceKind', 'sourceEventId'], context);
  return {
    knowledgeId: id(object.knowledgeId, `${context}.knowledgeId`),
    factId: id(object.factId, `${context}.factId`),
    sourceKind: readEnum(object.sourceKind, WORLD_KNOWLEDGE_SOURCE_KINDS, `${context}.sourceKind`),
    sourceEventId: nullableEventId(object.sourceEventId),
  };
}

function parseIntention(value: unknown, context: string): WorldIntentionState {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['intentionId', 'summary', 'urgency', 'status', 'sourceEventId'],
    context,
  );
  return {
    intentionId: id(object.intentionId, `${context}.intentionId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    urgency: readEnum(object.urgency, WORLD_INTENTION_URGENCIES, `${context}.urgency`),
    status: readEnum(object.status, WORLD_INTENTION_STATUSES, `${context}.status`),
    sourceEventId: nullableEventId(object.sourceEventId),
  };
}

function parseCommitment(value: unknown, context: string): WorldCommitmentState {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'commitmentId',
      'summary',
      'madeToCharacterId',
      'status',
      'sourceEventId',
      'resolutionEventId',
    ],
    context,
  );
  const madeTo = readString(object.madeToCharacterId, `${context}.madeToCharacterId`, {
    minLength: 1,
    maxLength: 80,
  });
  return {
    commitmentId: id(object.commitmentId, `${context}.commitmentId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    madeToCharacterId: madeTo === 'player' ? madeTo : stableId.character(madeTo),
    status: readEnum(object.status, WORLD_COMMITMENT_STATUSES, `${context}.status`),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    resolutionEventId: nullableEventId(object.resolutionEventId),
  };
}

function parseMatter(value: unknown, context: string): WorldUnresolvedMatterState {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['matterId', 'summary', 'status', 'sourceEventId', 'resolutionEventId', 'playerVisible'],
    context,
  );
  return {
    matterId: id(object.matterId, `${context}.matterId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    status: readEnum(object.status, WORLD_MATTER_STATUSES, `${context}.status`),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    resolutionEventId: nullableEventId(object.resolutionEventId),
    playerVisible: readBoolean(object.playerVisible, `${context}.playerVisible`),
  };
}

function parseRelationship(value: unknown, context: string): WorldRelationshipState {
  const object = readObject(value, context);
  assertExactKeys(object, ['attitude', 'sourceEventId'], context);
  return {
    attitude: readEnum(object.attitude, WORLD_RELATIONSHIP_ATTITUDES, `${context}.attitude`),
    sourceEventId: nullableEventId(object.sourceEventId),
  };
}

function parseContinuityCollections(object: Record<string, unknown>, context: string) {
  return {
    knowledge: readArray(object.knowledge, `${context}.knowledge`, { maxLength: 500 }).map(
      (item, index) => parseKnowledge(item, `${context}.knowledge[${index}]`),
    ),
    intentions: readArray(object.intentions, `${context}.intentions`, { maxLength: 100 }).map(
      (item, index) => parseIntention(item, `${context}.intentions[${index}]`),
    ),
    commitments: readArray(object.commitments, `${context}.commitments`, { maxLength: 200 }).map(
      (item, index) => parseCommitment(item, `${context}.commitments[${index}]`),
    ),
    unresolvedMatters: readArray(object.unresolvedMatters, `${context}.unresolvedMatters`, {
      maxLength: 200,
    }).map((item, index) => parseMatter(item, `${context}.unresolvedMatters[${index}]`)),
  };
}

export function parseWorldCharacterState(value: unknown, index: number): WorldCharacterState {
  const context = `WorldState.characterStates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'characterId',
      'locationId',
      'present',
      'memoryDepth',
      'trustToPlayer',
      'trustEvidence',
      'beliefs',
      'knowledge',
      'intentions',
      'commitments',
      'unresolvedMatters',
      'relationshipToPlayer',
      'emotionalState',
      'memoryEventIds',
      'nextDecisionAtMs',
    ],
    context,
  );
  const trustEvidence = readArray(object.trustEvidence, `${context}.trustEvidence`, {
    maxLength: 500,
  }).map((item, itemIndex) => parseTrustEvidence(item, `${context}.trustEvidence[${itemIndex}]`));
  const beliefs = readArray(object.beliefs, `${context}.beliefs`, { maxLength: 200 }).map(
    (item, itemIndex) => parseBelief(item, `${context}.beliefs[${itemIndex}]`),
  );
  const continuity = parseContinuityCollections(object, context);
  [
    trustEvidence.map((item) => item.evidenceId),
    beliefs.map((item) => item.beliefId),
    continuity.knowledge.map((item) => item.knowledgeId),
    continuity.intentions.map((item) => item.intentionId),
    continuity.commitments.map((item) => item.commitmentId),
    continuity.unresolvedMatters.map((item) => item.matterId),
  ].forEach((ids) => unique(ids, context));
  return {
    characterId: stableId.character(object.characterId),
    locationId: id(object.locationId, `${context}.locationId`),
    present: readBoolean(object.present, `${context}.present`),
    memoryDepth: readEnum(
      object.memoryDepth,
      WORLD_CHARACTER_MEMORY_DEPTHS,
      `${context}.memoryDepth`,
    ),
    trustToPlayer: readInteger(object.trustToPlayer, `${context}.trustToPlayer`, {
      min: 0,
      max: 100,
    }),
    trustEvidence,
    beliefs,
    ...continuity,
    relationshipToPlayer: parseRelationship(
      object.relationshipToPlayer,
      `${context}.relationshipToPlayer`,
    ),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 120,
    }),
    memoryEventIds: eventIds(object.memoryEventIds, `${context}.memoryEventIds`, 2_000),
    nextDecisionAtMs: readInteger(object.nextDecisionAtMs, `${context}.nextDecisionAtMs`, {
      min: 0,
    }),
  };
}
