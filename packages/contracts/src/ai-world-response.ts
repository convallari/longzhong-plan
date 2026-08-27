import { parseStableId, stableId } from './ids';
import { AI_WORLD_EFFECT_ITEM_CONTRACTS } from './ai-world-effect-contract';
import {
  AI_WORLD_BELIEF_EVIDENCE_KINDS,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  AI_WORLD_OUTCOME_STATUSES,
  AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS,
  AI_WORLD_RESOLUTION_KINDS,
  type AiWorldBeliefUpdateProposal,
  type AiWorldEvolutionResponse,
  type AiWorldCommitmentUpdateProposal,
  type AiWorldIntentionUpdateProposal,
  type AiWorldKnowledgeProposal,
  type AiWorldMatterUpdateProposal,
  type AiWorldStateTransitionProposal,
  type AiWorldSupportingActorUpdateProposal,
  type AiWorldTrustEvidenceProposal,
} from './ai-world';
import { parseAiWorldPublicBeats } from './ai-world-public-beat-parser';
import { AI_WORLD_MAX_SUPPORTING_ACTORS } from './ai-world-request-sections';
import {
  WORLD_KNOWLEDGE_SOURCE_KINDS,
  WORLD_INTERACTION_OBLIGATION_KINDS,
  WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
  WORLD_INTENTION_URGENCIES,
  WORLD_RELATIONSHIP_ATTITUDES,
  WORLD_TRUST_EVIDENCE_KINDS,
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

const RESPONSE_KEYS = [
  'contractVersion',
  'requestId',
  'basedOnRevision',
  'actionTag',
  'resolution',
  'beats',
  'establishedCharacterIds',
  'responseRequiredFromCharacterIds',
  'playerResponseExpectation',
  'interactionObligationKind',
  'interactionObligationResolution',
  'timeAdvanceMs',
  'evidence',
  'beliefUpdates',
  'knowledgeUpdates',
  'intentionUpdates',
  'commitmentUpdates',
  'matterUpdates',
  'supportingActorUpdates',
  'relationshipAttitudeUpdate',
  'emotionalState',
  'destinationLocationId',
  'nextDecisionInMs',
] as const;

const LOCAL_NEXT_DECISION_MS = 25_000;

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function fields(contract: {
  readonly fields: readonly { readonly name: string }[];
}): readonly string[] {
  return contract.fields.map((field) => field.name);
}

function parseEvidence(value: unknown, context: string): AiWorldTrustEvidenceProposal {
  const object = readObject(value, context);
  assertExactKeys(object, fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.evidence.variants[0]), context);
  return {
    kind: readEnum(object.kind, WORLD_TRUST_EVIDENCE_KINDS, `${context}.kind`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
  };
}

function parseBelief(value: unknown, context: string): AiWorldBeliefUpdateProposal {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.beliefUpdates.variants[0]),
    context,
  );
  return {
    beliefId: id(object.beliefId, `${context}.beliefId`),
    proposition: readString(object.proposition, `${context}.proposition`, {
      minLength: 1,
      maxLength: 400,
    }),
    confidence: readInteger(object.confidence, `${context}.confidence`, { min: 0, max: 100 }),
    evidenceKind: readEnum(
      object.evidenceKind,
      AI_WORLD_BELIEF_EVIDENCE_KINDS,
      `${context}.evidenceKind`,
    ),
  };
}

function parseKnowledge(value: unknown, context: string): AiWorldKnowledgeProposal {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.knowledgeUpdates.variants[0]),
    context,
  );
  return {
    knowledgeId: id(object.knowledgeId, `${context}.knowledgeId`),
    factId: id(object.factId, `${context}.factId`),
    sourceKind: readEnum(object.sourceKind, WORLD_KNOWLEDGE_SOURCE_KINDS, `${context}.sourceKind`),
  };
}

function parseTransition(value: unknown, context: string): AiWorldStateTransitionProposal {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.intentionUpdates.variants[1]),
    context,
  );
  return {
    targetId: id(object.targetId, `${context}.targetId`),
    status: id(object.status, `${context}.status`),
  };
}

function parseIntentionUpdate(value: unknown, context: string): AiWorldIntentionUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.intentionUpdates.variants[0]),
    context,
  );
  if (object.status !== 'active') throw new TypeError(`${context}.status must be active`);
  return {
    intentionId: id(object.intentionId, `${context}.intentionId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    urgency: readEnum(object.urgency, WORLD_INTENTION_URGENCIES, `${context}.urgency`),
    status: 'active',
  };
}

function parseCommitmentUpdate(value: unknown, context: string): AiWorldCommitmentUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.commitmentUpdates.variants[0]),
    context,
  );
  if (object.status !== 'active') throw new TypeError(`${context}.status must be active`);
  const madeTo = readString(object.madeToCharacterId, `${context}.madeToCharacterId`, {
    minLength: 1,
    maxLength: 80,
  });
  return {
    commitmentId: id(object.commitmentId, `${context}.commitmentId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    madeToCharacterId: madeTo === 'player' ? 'player' : stableId.character(madeTo),
    status: 'active',
  };
}

function parseMatterUpdate(value: unknown, context: string): AiWorldMatterUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(
    object,
    fields(AI_WORLD_EFFECT_ITEM_CONTRACTS.matterUpdates.variants[0]),
    context,
  );
  if (object.status !== 'open') throw new TypeError(`${context}.status must be open`);
  return {
    matterId: id(object.matterId, `${context}.matterId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    playerVisible: readBoolean(object.playerVisible, `${context}.playerVisible`),
    status: 'open',
  };
}

function parseCollections(object: Record<string, unknown>, context: string) {
  return {
    evidence: readArray(object.evidence, `${context}.evidence`, { maxLength: 8 }).map(
      (item, index) => parseEvidence(item, `${context}.evidence[${index}]`),
    ),
    beliefUpdates: readArray(object.beliefUpdates, `${context}.beliefUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseBelief(item, `${context}.beliefUpdates[${index}]`)),
    knowledgeUpdates: readArray(object.knowledgeUpdates, `${context}.knowledgeUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseKnowledge(item, `${context}.knowledgeUpdates[${index}]`)),
    intentionUpdates: readArray(object.intentionUpdates, `${context}.intentionUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseIntentionUpdate(item, `${context}.intentionUpdates[${index}]`)),
    commitmentUpdates: readArray(object.commitmentUpdates, `${context}.commitmentUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseCommitmentUpdate(item, `${context}.commitmentUpdates[${index}]`)),
    matterUpdates: readArray(object.matterUpdates, `${context}.matterUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseMatterUpdate(item, `${context}.matterUpdates[${index}]`)),
  };
}

function parseSupportingActorUpdate(
  value: unknown,
  index: number,
): AiWorldSupportingActorUpdateProposal {
  const context = `AiWorldEvolutionResponse.supportingActorUpdates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'actorId',
      'interactionObligationResolution',
      'evidence',
      'beliefUpdates',
      'knowledgeUpdates',
      'intentionUpdates',
      'commitmentUpdates',
      'matterUpdates',
      'relationshipAttitudeUpdate',
      'emotionalState',
    ],
    context,
  );
  return {
    actorId: stableId.character(object.actorId),
    interactionObligationResolution:
      object.interactionObligationResolution === undefined ||
      object.interactionObligationResolution === null
        ? null
        : readEnum(
            object.interactionObligationResolution,
            WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
            `${context}.interactionObligationResolution`,
          ),
    ...parseCollections(object, context),
    relationshipAttitudeUpdate:
      object.relationshipAttitudeUpdate === null
        ? null
        : readEnum(
            object.relationshipAttitudeUpdate,
            WORLD_RELATIONSHIP_ATTITUDES,
            `${context}.relationshipAttitudeUpdate`,
          ),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
  };
}

function parseInteractionFields(object: Record<string, unknown>) {
  const context = 'AiWorldEvolutionResponse';
  return {
    establishedCharacterIds:
      object.establishedCharacterIds === undefined || object.establishedCharacterIds === null
        ? []
        : readArray(object.establishedCharacterIds, `${context}.establishedCharacterIds`, {
            maxLength: 20,
          }).map(stableId.character),
    responseRequiredFromCharacterIds:
      object.responseRequiredFromCharacterIds === undefined ||
      object.responseRequiredFromCharacterIds === null
        ? []
        : readArray(
            object.responseRequiredFromCharacterIds,
            `${context}.responseRequiredFromCharacterIds`,
            { maxLength: 2 },
          ).map(stableId.character),
    interactionObligationKind:
      object.interactionObligationKind === undefined || object.interactionObligationKind === null
        ? null
        : readEnum(
            object.interactionObligationKind,
            WORLD_INTERACTION_OBLIGATION_KINDS,
            `${context}.interactionObligationKind`,
          ),
    interactionObligationResolution:
      object.interactionObligationResolution === undefined ||
      object.interactionObligationResolution === null
        ? null
        : readEnum(
            object.interactionObligationResolution,
            WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
            `${context}.interactionObligationResolution`,
          ),
  };
}

function parseResolution(value: unknown) {
  const context = 'AiWorldEvolutionResponse.resolution';
  const object = readObject(value, context);
  assertExactKeys(object, ['kind', 'status'], context);
  return {
    kind: readEnum(object.kind, AI_WORLD_RESOLUTION_KINDS, `${context}.kind`),
    status: readEnum(object.status, AI_WORLD_OUTCOME_STATUSES, `${context}.status`),
  };
}

export function parseAiWorldEvolutionResponse(value: unknown): AiWorldEvolutionResponse {
  const context = 'AiWorldEvolutionResponse';
  const object = readObject(value, context);
  assertExactKeys(object, RESPONSE_KEYS, context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_WORLD_EVOLUTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    basedOnRevision: readInteger(object.basedOnRevision, `${context}.basedOnRevision`, { min: 0 }),
    actionTag: id(object.actionTag, `${context}.actionTag`),
    resolution: parseResolution(object.resolution),
    beats: parseAiWorldPublicBeats(object.beats),
    ...parseInteractionFields(object),
    playerResponseExpectation:
      object.playerResponseExpectation === undefined || object.playerResponseExpectation === null
        ? 'none'
        : readEnum(
            object.playerResponseExpectation,
            AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS,
            `${context}.playerResponseExpectation`,
          ),
    timeAdvanceMs: readInteger(object.timeAdvanceMs, `${context}.timeAdvanceMs`, {
      min: 0,
      max: 86_400_000,
    }),
    ...parseCollections(object, context),
    supportingActorUpdates:
      object.supportingActorUpdates === undefined || object.supportingActorUpdates === null
        ? []
        : readArray(object.supportingActorUpdates, `${context}.supportingActorUpdates`, {
            maxLength: AI_WORLD_MAX_SUPPORTING_ACTORS,
          }).map(parseSupportingActorUpdate),
    relationshipAttitudeUpdate:
      object.relationshipAttitudeUpdate === null
        ? null
        : readEnum(
            object.relationshipAttitudeUpdate,
            WORLD_RELATIONSHIP_ATTITUDES,
            `${context}.relationshipAttitudeUpdate`,
          ),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    destinationLocationId:
      object.destinationLocationId === null
        ? null
        : id(object.destinationLocationId, `${context}.destinationLocationId`),
    nextDecisionInMs: LOCAL_NEXT_DECISION_MS,
  };
}

export { assertAiWorldEvolutionResponseMatchesRequest } from './ai-world-response-match';
