import type { ActId, ChapterId, CharacterId, RequestId, SceneId } from './ids';
import { parseStableId, stableId } from './ids';
import {
  WORLD_ARBITRATION_REASONS,
  WORLD_EVENT_KINDS,
  WORLD_RELATIONSHIP_ATTITUDES,
  type WorldArbitrationReason,
  type WorldEventKind,
  type WorldRelationshipAttitude,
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

export const AI_SCENE_ARBITRATION_CONTRACT_VERSION = 3 as const;
export const AI_SCENE_ARBITRATION_TURN_ROLES = ['primary', 'interjector'] as const;
export type AiSceneArbitrationTurnRole = (typeof AI_SCENE_ARBITRATION_TURN_ROLES)[number];

export const AI_SCENE_SPEECH_ACTS = [
  'question',
  'request',
  'proposal',
  'action',
  'statement',
  'acknowledgement',
  'emotion',
  'unclear',
] as const;
export type AiSceneSpeechAct = (typeof AI_SCENE_SPEECH_ACTS)[number];

export const AI_SCENE_RESPONSE_NEEDS = ['required', 'optional', 'none'] as const;
export type AiSceneResponseNeed = (typeof AI_SCENE_RESPONSE_NEEDS)[number];

export const AI_SCENE_CONTINUATIONS = ['hold', 'may', 'continue'] as const;
export type AiSceneContinuation = (typeof AI_SCENE_CONTINUATIONS)[number];

export const AI_SCENE_SILENCE_REASONS = [
  'player_action_speaks_for_itself',
  'no_available_actor_can_answer',
  'no_social_response_warranted',
  'deliberate_scene_silence',
] as const;
export type AiSceneSilenceReason = (typeof AI_SCENE_SILENCE_REASONS)[number];

export interface AiSceneArbitrationCandidate {
  readonly characterId: CharacterId;
  readonly publicRole: string;
  readonly baseRelationToPlayer: string;
  readonly relationshipAttitude: WorldRelationshipAttitude;
  readonly activeIntentions: readonly string[];
  readonly reactionTraits: readonly string[];
  readonly explicitlyAddressed: boolean;
  readonly recentInterlocutor: boolean;
  readonly sceneLead: boolean;
  readonly alreadyResponded: boolean;
}

export interface AiSceneArbitrationVisibleEvent {
  readonly eventId: string;
  readonly actorId: string;
  readonly kind: WorldEventKind;
  readonly text: string;
}

export interface AiSceneArbitrationRequest {
  readonly contractVersion: typeof AI_SCENE_ARBITRATION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly worldRevision: number;
  readonly interactionId: string;
  readonly triggerEvent: AiSceneArbitrationVisibleEvent;
  readonly visibleEvents: readonly AiSceneArbitrationVisibleEvent[];
  readonly sceneObjective: string;
  readonly historyPressure: number;
  readonly candidates: readonly AiSceneArbitrationCandidate[];
  readonly repairOfRequestId: RequestId | null;
}

export interface AiSceneArbitrationTurn {
  readonly actorId: CharacterId;
  readonly role: AiSceneArbitrationTurnRole;
  readonly reason: WorldArbitrationReason;
}

export interface AiSceneArbitrationResponse {
  readonly contractVersion: typeof AI_SCENE_ARBITRATION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly basedOnRevision: number;
  readonly speechAct: AiSceneSpeechAct;
  readonly responseNeed: AiSceneResponseNeed;
  readonly sceneContinuation: AiSceneContinuation;
  readonly continuationEventId: string | null;
  readonly silenceReason: AiSceneSilenceReason | null;
  readonly turns: readonly AiSceneArbitrationTurn[];
}

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function strings(value: unknown, context: string) {
  return readArray(value, context, { maxLength: 20 }).map((item, index) =>
    readString(item, `${context}[${index}]`, { minLength: 1, maxLength: 240 }),
  );
}

function parseVisibleEvent(value: unknown, context: string): AiSceneArbitrationVisibleEvent {
  const object = readObject(value, context);
  assertExactKeys(object, ['eventId', 'actorId', 'kind', 'text'], context);
  return {
    eventId: id(object.eventId, `${context}.eventId`),
    actorId: readString(object.actorId, `${context}.actorId`, { minLength: 1, maxLength: 80 }),
    kind: readEnum(object.kind, WORLD_EVENT_KINDS, `${context}.kind`),
    text: readString(object.text, `${context}.text`, { minLength: 1, maxLength: 1_200 }),
  };
}

function parseCandidate(value: unknown, index: number): AiSceneArbitrationCandidate {
  const context = `AiSceneArbitrationRequest.candidates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'characterId',
      'publicRole',
      'baseRelationToPlayer',
      'relationshipAttitude',
      'activeIntentions',
      'reactionTraits',
      'explicitlyAddressed',
      'recentInterlocutor',
      'sceneLead',
      'alreadyResponded',
    ],
    context,
  );
  return {
    characterId: stableId.character(object.characterId),
    publicRole: readString(object.publicRole, `${context}.publicRole`, {
      minLength: 1,
      maxLength: 160,
    }),
    baseRelationToPlayer: readString(
      object.baseRelationToPlayer,
      `${context}.baseRelationToPlayer`,
      { minLength: 1, maxLength: 160 },
    ),
    relationshipAttitude: readEnum(
      object.relationshipAttitude,
      WORLD_RELATIONSHIP_ATTITUDES,
      `${context}.relationshipAttitude`,
    ),
    activeIntentions: strings(object.activeIntentions, `${context}.activeIntentions`),
    reactionTraits: strings(object.reactionTraits, `${context}.reactionTraits`),
    explicitlyAddressed: readBoolean(object.explicitlyAddressed, `${context}.explicitlyAddressed`),
    recentInterlocutor: readBoolean(object.recentInterlocutor, `${context}.recentInterlocutor`),
    sceneLead: readBoolean(object.sceneLead, `${context}.sceneLead`),
    alreadyResponded: readBoolean(object.alreadyResponded, `${context}.alreadyResponded`),
  };
}

export function parseAiSceneArbitrationRequest(value: unknown): AiSceneArbitrationRequest {
  const context = 'AiSceneArbitrationRequest';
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
      'interactionId',
      'triggerEvent',
      'visibleEvents',
      'sceneObjective',
      'historyPressure',
      'candidates',
      'repairOfRequestId',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_SCENE_ARBITRATION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  const candidates = readArray(object.candidates, `${context}.candidates`, {
    minLength: 1,
    maxLength: 20,
  }).map(parseCandidate);
  if (new Set(candidates.map((candidate) => candidate.characterId)).size !== candidates.length) {
    throw new TypeError(`${context} contains duplicate candidates`);
  }
  return {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    worldRevision: readInteger(object.worldRevision, `${context}.worldRevision`, { min: 0 }),
    interactionId: id(object.interactionId, `${context}.interactionId`),
    triggerEvent: parseVisibleEvent(object.triggerEvent, `${context}.triggerEvent`),
    visibleEvents: readArray(object.visibleEvents, `${context}.visibleEvents`, {
      maxLength: 30,
    }).map((event, index) => parseVisibleEvent(event, `${context}.visibleEvents[${index}]`)),
    sceneObjective: readString(object.sceneObjective, `${context}.sceneObjective`, {
      minLength: 1,
      maxLength: 300,
    }),
    historyPressure: readInteger(object.historyPressure, `${context}.historyPressure`, {
      min: 0,
      max: 100,
    }),
    candidates,
    repairOfRequestId:
      object.repairOfRequestId === null ? null : stableId.request(object.repairOfRequestId),
  };
}

export function parseAiSceneArbitrationResponse(value: unknown): AiSceneArbitrationResponse {
  const context = 'AiSceneArbitrationResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'basedOnRevision',
      'speechAct',
      'responseNeed',
      'sceneContinuation',
      'continuationEventId',
      'silenceReason',
      'turns',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_SCENE_ARBITRATION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  const turns = readArray(object.turns, `${context}.turns`, { maxLength: 2 }).map((item, index) => {
    const turnContext = `${context}.turns[${index}]`;
    const turn = readObject(item, turnContext);
    assertExactKeys(turn, ['actorId', 'role', 'reason'], turnContext);
    return {
      actorId: stableId.character(turn.actorId),
      role: readEnum(turn.role, AI_SCENE_ARBITRATION_TURN_ROLES, `${turnContext}.role`),
      reason: readEnum(turn.reason, WORLD_ARBITRATION_REASONS, `${turnContext}.reason`),
    };
  });
  if (new Set(turns.map((turn) => turn.actorId)).size !== turns.length) {
    throw new TypeError(`${context} contains duplicate actors`);
  }
  if (turns.filter((turn) => turn.role === 'primary').length > 1) {
    throw new TypeError(`${context} contains more than one primary`);
  }
  if (turns.filter((turn) => turn.role === 'interjector').length > 1) {
    throw new TypeError(`${context} contains more than one interjector`);
  }
  return {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    basedOnRevision: readInteger(object.basedOnRevision, `${context}.basedOnRevision`, { min: 0 }),
    speechAct: readEnum(object.speechAct, AI_SCENE_SPEECH_ACTS, `${context}.speechAct`),
    responseNeed: readEnum(object.responseNeed, AI_SCENE_RESPONSE_NEEDS, `${context}.responseNeed`),
    sceneContinuation: readEnum(
      object.sceneContinuation,
      AI_SCENE_CONTINUATIONS,
      `${context}.sceneContinuation`,
    ),
    continuationEventId:
      object.continuationEventId === null
        ? null
        : id(object.continuationEventId, `${context}.continuationEventId`),
    silenceReason:
      object.silenceReason === null
        ? null
        : readEnum(object.silenceReason, AI_SCENE_SILENCE_REASONS, `${context}.silenceReason`),
    turns,
  };
}

export function assertAiSceneArbitrationMatchesRequest(
  request: AiSceneArbitrationRequest,
  response: AiSceneArbitrationResponse,
): AiSceneArbitrationResponse {
  if (response.requestId !== request.requestId)
    throw new TypeError('AI arbitration requestId mismatch');
  if (response.basedOnRevision !== request.worldRevision) {
    throw new TypeError('AI arbitration response revision is stale');
  }
  const explicitPlayerAction = request.triggerEvent.kind === 'player_action';
  if (explicitPlayerAction && response.speechAct !== 'action') {
    throw new TypeError('AI arbitration cannot demote an explicit player action');
  }
  if (request.triggerEvent.kind === 'player_utterance' && response.speechAct === 'action') {
    throw new TypeError('AI arbitration cannot execute explicit player speech as an action');
  }
  if (explicitPlayerAction && response.turns.length === 0) {
    throw new TypeError('AI arbitration explicit player action requires a visible result turn');
  }
  if (
    (response.speechAct === 'question' || response.speechAct === 'request') &&
    response.responseNeed !== 'required'
  ) {
    throw new TypeError('AI arbitration question or request must require a response');
  }
  if (
    response.responseNeed === 'required' &&
    !response.turns.some((turn) => turn.role === 'primary')
  ) {
    throw new TypeError('AI arbitration required response must include a primary');
  }
  if (response.responseNeed === 'none' && response.turns.length > 0) {
    throw new TypeError('AI arbitration none response need cannot select a responder');
  }
  if (response.turns.length === 0 && response.silenceReason === null) {
    throw new TypeError('AI arbitration silence requires a reason');
  }
  if (response.turns.length > 0 && response.silenceReason !== null) {
    throw new TypeError('AI arbitration responder selection cannot include a silence reason');
  }
  if (
    response.continuationEventId !== null &&
    (response.continuationEventId === request.triggerEvent.eventId ||
      !request.visibleEvents.some((event) => event.eventId === response.continuationEventId))
  ) {
    throw new TypeError('AI arbitration continuation event is unavailable');
  }
  for (const turn of response.turns) {
    const candidate = request.candidates.find((item) => item.characterId === turn.actorId);
    if (candidate === undefined || candidate.alreadyResponded) {
      throw new TypeError('AI arbitration selected an unavailable candidate');
    }
  }
  return response;
}
