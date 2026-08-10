import type { ActId, ChapterId, CharacterId, RequestId, SceneId } from './ids';
import { parseStableId, stableId } from './ids';
import {
  WORLD_TRUST_EVIDENCE_KINDS,
  type WorldTrustEvidenceKind,
} from './world';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const AI_WORLD_EVOLUTION_CONTRACT_VERSION = 1 as const;
export const AI_WORLD_ACTION_KINDS = ['speak', 'act', 'observe', 'move', 'wait'] as const;
export const AI_WORLD_BELIEF_EVIDENCE_KINDS = ['supports', 'contradicts'] as const;
export type AiWorldActionKind = (typeof AI_WORLD_ACTION_KINDS)[number];
export type AiWorldBeliefEvidenceKind = (typeof AI_WORLD_BELIEF_EVIDENCE_KINDS)[number];

export interface AiWorldActorBelief {
  readonly beliefId: string;
  readonly proposition: string;
  readonly confidence: number;
}

export interface AiWorldActorContext {
  readonly characterId: CharacterId;
  readonly locationId: string;
  readonly persona: string;
  readonly trustToPlayer: number;
  readonly beliefs: readonly AiWorldActorBelief[];
  readonly goals: readonly string[];
  readonly emotionalState: string;
  readonly relevantMemories: readonly string[];
}

export interface AiWorldVisibleEvent {
  readonly eventId: string;
  readonly actorId: string;
  readonly text: string;
}

export interface AiWorldAllowedAction {
  readonly actionTag: string;
  readonly kind: AiWorldActionKind;
  readonly description: string;
  readonly allowedLocationIds: readonly string[];
}

export interface AiWorldEvolutionRequest {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly worldRevision: number;
  readonly simulationTimeMs: number;
  readonly actor: AiWorldActorContext;
  readonly visibleEvents: readonly AiWorldVisibleEvent[];
  readonly allowedActions: readonly AiWorldAllowedAction[];
  readonly constraints: readonly string[];
  readonly playerInput?: string;
  readonly repairOfRequestId: RequestId | null;
}

export interface AiWorldTrustEvidenceProposal {
  readonly kind: WorldTrustEvidenceKind;
  readonly summary: string;
}

export interface AiWorldBeliefUpdateProposal {
  readonly beliefId: string;
  readonly proposition: string;
  readonly confidence: number;
  readonly evidenceKind: AiWorldBeliefEvidenceKind;
}

export interface AiWorldEvolutionResponse {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly basedOnRevision: number;
  readonly actionTag: string;
  readonly publicText: string;
  readonly observableAction: string;
  readonly addressedCharacterIds: readonly CharacterId[];
  readonly timeAdvanceMs: number;
  readonly evidence: readonly AiWorldTrustEvidenceProposal[];
  readonly beliefUpdates: readonly AiWorldBeliefUpdateProposal[];
  readonly goalUpdate: string | null;
  readonly emotionalState: string;
  readonly destinationLocationId: string | null;
  readonly nextDecisionInMs: number;
}

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function stringList(
  value: unknown,
  context: string,
  maxLength: number,
  itemMaxLength: number,
): readonly string[] {
  return readArray(value, context, { maxLength }).map((item, index) =>
    readString(item, `${context}[${index}]`, { minLength: 1, maxLength: itemMaxLength }),
  );
}

function parseActor(value: unknown): AiWorldActorContext {
  const context = 'AiWorldEvolutionRequest.actor';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'characterId',
      'locationId',
      'persona',
      'trustToPlayer',
      'beliefs',
      'goals',
      'emotionalState',
      'relevantMemories',
    ],
    context,
  );
  const beliefs = readArray(object.beliefs, `${context}.beliefs`, { maxLength: 30 }).map(
    (item, index) => {
      const beliefContext = `${context}.beliefs[${index}]`;
      const belief = readObject(item, beliefContext);
      assertExactKeys(belief, ['beliefId', 'proposition', 'confidence'], beliefContext);
      return {
        beliefId: id(belief.beliefId, `${beliefContext}.beliefId`),
        proposition: readString(belief.proposition, `${beliefContext}.proposition`, {
          minLength: 1,
          maxLength: 400,
        }),
        confidence: readInteger(belief.confidence, `${beliefContext}.confidence`, {
          min: 0,
          max: 100,
        }),
      };
    },
  );
  return {
    characterId: stableId.character(object.characterId),
    locationId: id(object.locationId, `${context}.locationId`),
    persona: readString(object.persona, `${context}.persona`, { minLength: 1, maxLength: 800 }),
    trustToPlayer: readInteger(object.trustToPlayer, `${context}.trustToPlayer`, {
      min: 0,
      max: 100,
    }),
    beliefs,
    goals: stringList(object.goals, `${context}.goals`, 20, 240),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    relevantMemories: stringList(
      object.relevantMemories,
      `${context}.relevantMemories`,
      20,
      500,
    ),
  };
}

function parseAllowedAction(value: unknown, index: number): AiWorldAllowedAction {
  const context = `AiWorldEvolutionRequest.allowedActions[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['actionTag', 'kind', 'description', 'allowedLocationIds'], context);
  return {
    actionTag: id(object.actionTag, `${context}.actionTag`),
    kind: readEnum(object.kind, AI_WORLD_ACTION_KINDS, `${context}.kind`),
    description: readString(object.description, `${context}.description`, {
      minLength: 1,
      maxLength: 300,
    }),
    allowedLocationIds: readArray(object.allowedLocationIds, `${context}.allowedLocationIds`, {
      maxLength: 20,
    }).map((location, locationIndex) =>
      id(location, `${context}.allowedLocationIds[${locationIndex}]`),
    ),
  };
}

export function parseAiWorldEvolutionRequest(value: unknown): AiWorldEvolutionRequest {
  const context = 'AiWorldEvolutionRequest';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'chapterId',
      'actId',
      'sceneId',
      'worldRevision',
      'simulationTimeMs',
      'actor',
      'visibleEvents',
      'allowedActions',
      'constraints',
      'playerInput',
      'repairOfRequestId',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_WORLD_EVOLUTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  const visibleEvents = readArray(object.visibleEvents, `${context}.visibleEvents`, {
    maxLength: 30,
  }).map((item, index) => {
    const eventContext = `${context}.visibleEvents[${index}]`;
    const event = readObject(item, eventContext);
    assertExactKeys(event, ['eventId', 'actorId', 'text'], eventContext);
    return {
      eventId: id(event.eventId, `${eventContext}.eventId`),
      actorId: readString(event.actorId, `${eventContext}.actorId`, {
        minLength: 1,
        maxLength: 80,
      }),
      text: readString(event.text, `${eventContext}.text`, { minLength: 1, maxLength: 1_200 }),
    };
  });
  const allowedActions = readArray(object.allowedActions, `${context}.allowedActions`, {
    minLength: 1,
    maxLength: 20,
  }).map(parseAllowedAction);
  if (new Set(allowedActions.map((item) => item.actionTag)).size !== allowedActions.length) {
    throw new TypeError(`${context}.allowedActions contains duplicate action tags`);
  }
  const base = {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    worldRevision: readInteger(object.worldRevision, `${context}.worldRevision`, { min: 0 }),
    simulationTimeMs: readInteger(object.simulationTimeMs, `${context}.simulationTimeMs`, {
      min: 0,
    }),
    actor: parseActor(object.actor),
    visibleEvents,
    allowedActions,
    constraints: stringList(object.constraints, `${context}.constraints`, 30, 400),
    repairOfRequestId:
      object.repairOfRequestId === null ? null : stableId.request(object.repairOfRequestId),
  };
  if (object.playerInput === undefined) return base;
  return {
    ...base,
    playerInput: readString(object.playerInput, `${context}.playerInput`, {
      minLength: 1,
      maxLength: 1_000,
    }),
  };
}

function parseTrustEvidence(value: unknown, index: number): AiWorldTrustEvidenceProposal {
  const context = `AiWorldEvolutionResponse.evidence[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['kind', 'summary'], context);
  return {
    kind: readEnum(object.kind, WORLD_TRUST_EVIDENCE_KINDS, `${context}.kind`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
  };
}

function parseBeliefUpdate(value: unknown, index: number): AiWorldBeliefUpdateProposal {
  const context = `AiWorldEvolutionResponse.beliefUpdates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['beliefId', 'proposition', 'confidence', 'evidenceKind'], context);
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

export function parseAiWorldEvolutionResponse(value: unknown): AiWorldEvolutionResponse {
  const context = 'AiWorldEvolutionResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'basedOnRevision',
      'actionTag',
      'publicText',
      'observableAction',
      'addressedCharacterIds',
      'timeAdvanceMs',
      'evidence',
      'beliefUpdates',
      'goalUpdate',
      'emotionalState',
      'destinationLocationId',
      'nextDecisionInMs',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_WORLD_EVOLUTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    basedOnRevision: readInteger(object.basedOnRevision, `${context}.basedOnRevision`, { min: 0 }),
    actionTag: id(object.actionTag, `${context}.actionTag`),
    publicText: readString(object.publicText, `${context}.publicText`, {
      minLength: 1,
      maxLength: 1_200,
    }),
    observableAction: readString(object.observableAction, `${context}.observableAction`, {
      minLength: 1,
      maxLength: 500,
    }),
    addressedCharacterIds: readArray(
      object.addressedCharacterIds,
      `${context}.addressedCharacterIds`,
      { maxLength: 20 },
    ).map(stableId.character),
    timeAdvanceMs: readInteger(object.timeAdvanceMs, `${context}.timeAdvanceMs`, {
      min: 0,
      max: 86_400_000,
    }),
    evidence: readArray(object.evidence, `${context}.evidence`, { maxLength: 8 }).map(
      parseTrustEvidence,
    ),
    beliefUpdates: readArray(object.beliefUpdates, `${context}.beliefUpdates`, {
      maxLength: 8,
    }).map(parseBeliefUpdate),
    goalUpdate:
      object.goalUpdate === null
        ? null
        : readString(object.goalUpdate, `${context}.goalUpdate`, { minLength: 1, maxLength: 240 }),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    destinationLocationId:
      object.destinationLocationId === null
        ? null
        : id(object.destinationLocationId, `${context}.destinationLocationId`),
    nextDecisionInMs: readInteger(object.nextDecisionInMs, `${context}.nextDecisionInMs`, {
      min: 1_000,
      max: 86_400_000,
    }),
  };
}

export function assertAiWorldEvolutionResponseMatchesRequest(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): AiWorldEvolutionResponse {
  if (response.requestId !== request.requestId) throw new TypeError('AI world requestId mismatch');
  if (response.basedOnRevision !== request.worldRevision) {
    throw new TypeError('AI world response revision is stale');
  }
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag);
  if (action === undefined) throw new TypeError('AI world action is not allowed');
  if (
    response.destinationLocationId !== null &&
    !action.allowedLocationIds.includes(response.destinationLocationId)
  ) {
    throw new TypeError('AI world destination is not allowed');
  }
  return response;
}
