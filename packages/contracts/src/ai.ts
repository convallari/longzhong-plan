import type {
  ActId,
  ChapterId,
  CharacterId,
  FactId,
  InteractionCandidateId,
  IntentId,
  RequestId,
  SceneId,
} from './ids';
import { stableId } from './ids';
import {
  parseAiSpeakerContext,
  parseAiVisibleFacts,
  type AiSpeakerContext,
  type AiVisibleFact,
} from './ai-context';
export { AI_FACT_DISCLOSURES } from './ai-context';
export type {
  AiFactDisclosure,
  AiSpeakerContext,
  AiSpeakerMemory,
  AiSpeakerOpenMatter,
  AiVisibleFact,
} from './ai-context';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const AI_INTENT_CONTRACT_VERSION = 2 as const;
export const AI_INTERACTION_CONTRACT_VERSION = 3 as const;
export const AI_DIALOGUE_CONTRACT_VERSION = 6 as const;
export const AI_EMOTIONS = ['neutral', 'warm', 'firm', 'concerned', 'surprised'] as const;
export const AI_DIALOGUE_TURN_KINDS = ['confirmed_action', 'ambient_idle'] as const;
export const AI_CONFIDENCE_LEVELS = ['low', 'medium', 'high'] as const;
export const AI_INTERACTION_CANDIDATE_KINDS = ['expression', 'question', 'action'] as const;
export const MAX_AI_PLAYER_TEXT_LENGTH = 280;

export type AiEmotion = (typeof AI_EMOTIONS)[number];
export type AiDialogueTurnKind = (typeof AI_DIALOGUE_TURN_KINDS)[number];
export type AiConfidence = (typeof AI_CONFIDENCE_LEVELS)[number];
export type AiInteractionCandidateKind = (typeof AI_INTERACTION_CANDIDATE_KINDS)[number];

export interface AiAllowedIntent {
  readonly intentId: IntentId;
  readonly label: string;
  readonly description: string;
}

export interface AiIntentCandidateRequest {
  readonly contractVersion: typeof AI_INTENT_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly speakerId: CharacterId;
  readonly playerText: string;
  readonly allowedIntents: readonly AiAllowedIntent[];
  readonly visibleFacts: readonly AiVisibleFact[];
}

export interface AiIntentCandidateResponse {
  readonly contractVersion: typeof AI_INTENT_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly candidateIntentId: IntentId | null;
  readonly confidence: AiConfidence;
}

export interface AiAllowedInteractionCandidate {
  readonly candidateId: InteractionCandidateId;
  readonly kind: AiInteractionCandidateKind;
  readonly label: string;
  readonly description: string;
}

export interface AiInteractionCandidateRequest {
  readonly contractVersion: typeof AI_INTERACTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly speakerId: CharacterId;
  readonly playerText: string;
  readonly allowedCandidates: readonly AiAllowedInteractionCandidate[];
  readonly visibleFacts: readonly AiVisibleFact[];
  readonly speakerContext: AiSpeakerContext;
}

export interface AiInteractionCandidateResponse {
  readonly contractVersion: typeof AI_INTERACTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly candidateId: InteractionCandidateId | null;
  readonly confidence: AiConfidence;
}

export interface AiDialogueRequest {
  readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly speakerId: CharacterId;
  readonly turnKind: AiDialogueTurnKind;
  readonly candidateId: InteractionCandidateId;
  readonly visibleFacts: readonly AiVisibleFact[];
  readonly speakerContext: AiSpeakerContext;
  readonly playerText?: string;
  readonly maxCharacters: number;
}

export interface AiDialogueLine {
  readonly speakerId: CharacterId;
  readonly text: string;
  readonly emotion: AiEmotion;
  readonly citedFactIds: readonly FactId[];
}

export interface AiDialogueResponse {
  readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly line: AiDialogueLine;
  readonly observableReaction: string;
  readonly transitionText: string | null;
}

export type AiDialogueStreamEvent =
  | {
      readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
      readonly type: 'start';
      readonly requestId: RequestId;
    }
  | {
      readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
      readonly type: 'text_delta';
      readonly requestId: RequestId;
      readonly text: string;
    }
  | {
      readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
      readonly type: 'complete';
      readonly requestId: RequestId;
      readonly response: AiDialogueResponse;
    };

function assertUnique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

function parseLocation(object: Record<string, unknown>, context: string) {
  return {
    requestId: stableId.request(object.requestId),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    speakerId: stableId.character(object.speakerId),
    visibleFacts: parseAiVisibleFacts(object.visibleFacts, `${context}.visibleFacts`),
  };
}

function parseAllowedIntent(value: unknown, index: number): AiAllowedIntent {
  const context = `AiIntentCandidateRequest.allowedIntents[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['intentId', 'label', 'description'], context);
  return {
    intentId: stableId.intent(object.intentId),
    label: readString(object.label, `${context}.label`, { minLength: 1, maxLength: 80 }),
    description: readString(object.description, `${context}.description`, {
      minLength: 1,
      maxLength: 240,
    }),
  };
}

function parseAllowedInteractionCandidate(
  value: unknown,
  index: number,
): AiAllowedInteractionCandidate {
  const context = `AiInteractionCandidateRequest.allowedCandidates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['candidateId', 'kind', 'label', 'description'], context);
  return {
    candidateId: stableId.interactionCandidate(object.candidateId),
    kind: readEnum(object.kind, AI_INTERACTION_CANDIDATE_KINDS, `${context}.kind`),
    label: readString(object.label, `${context}.label`, { minLength: 1, maxLength: 80 }),
    description: readString(object.description, `${context}.description`, {
      minLength: 1,
      maxLength: 240,
    }),
  };
}

export function parseAiIntentCandidateRequest(value: unknown): AiIntentCandidateRequest {
  const context = 'AiIntentCandidateRequest';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'chapterId',
      'actId',
      'sceneId',
      'speakerId',
      'playerText',
      'allowedIntents',
      'visibleFacts',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_INTENT_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  const allowedIntents = readArray(object.allowedIntents, `${context}.allowedIntents`, {
    minLength: 1,
    maxLength: 8,
  }).map(parseAllowedIntent);
  assertUnique(
    allowedIntents.map((intent) => intent.intentId),
    `${context}.allowedIntents`,
  );
  return {
    contractVersion: AI_INTENT_CONTRACT_VERSION,
    ...parseLocation(object, context),
    playerText: readString(object.playerText, `${context}.playerText`, {
      minLength: 1,
      maxLength: MAX_AI_PLAYER_TEXT_LENGTH,
    }),
    allowedIntents,
  };
}

export function parseAiIntentCandidateResponse(value: unknown): AiIntentCandidateResponse {
  const context = 'AiIntentCandidateResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['contractVersion', 'requestId', 'candidateIntentId', 'confidence'],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_INTENT_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  return {
    contractVersion: AI_INTENT_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    candidateIntentId:
      object.candidateIntentId === null ? null : stableId.intent(object.candidateIntentId),
    confidence: readEnum(object.confidence, AI_CONFIDENCE_LEVELS, `${context}.confidence`),
  };
}

export function parseAiInteractionCandidateRequest(value: unknown): AiInteractionCandidateRequest {
  const context = 'AiInteractionCandidateRequest';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'chapterId',
      'actId',
      'sceneId',
      'speakerId',
      'playerText',
      'allowedCandidates',
      'visibleFacts',
      'speakerContext',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_INTERACTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  const allowedCandidates = readArray(object.allowedCandidates, `${context}.allowedCandidates`, {
    minLength: 1,
    maxLength: 12,
  }).map(parseAllowedInteractionCandidate);
  assertUnique(
    allowedCandidates.map((candidate) => candidate.candidateId),
    `${context}.allowedCandidates`,
  );
  return {
    contractVersion: AI_INTERACTION_CONTRACT_VERSION,
    ...parseLocation(object, context),
    playerText: readString(object.playerText, `${context}.playerText`, {
      minLength: 1,
      maxLength: MAX_AI_PLAYER_TEXT_LENGTH,
    }),
    allowedCandidates,
    speakerContext: parseAiSpeakerContext(object.speakerContext),
  };
}

export function parseAiInteractionCandidateResponse(
  value: unknown,
): AiInteractionCandidateResponse {
  const context = 'AiInteractionCandidateResponse';
  const object = readObject(value, context);
  assertExactKeys(object, ['contractVersion', 'requestId', 'candidateId', 'confidence'], context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_INTERACTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  return {
    contractVersion: AI_INTERACTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    candidateId:
      object.candidateId === null ? null : stableId.interactionCandidate(object.candidateId),
    confidence: readEnum(object.confidence, AI_CONFIDENCE_LEVELS, `${context}.confidence`),
  };
}

export function assertAiInteractionCandidateAllowed(
  request: AiInteractionCandidateRequest,
  response: AiInteractionCandidateResponse,
): AiInteractionCandidateResponse {
  if (response.requestId !== request.requestId) {
    throw new TypeError('AI interaction response requestId does not match the request');
  }
  if (
    response.candidateId !== null &&
    !request.allowedCandidates.some((candidate) => candidate.candidateId === response.candidateId)
  ) {
    throw new TypeError(`AI interaction candidate ${response.candidateId} is not allowed`);
  }
  return response;
}

export function assertAiIntentCandidateAllowed(
  request: AiIntentCandidateRequest,
  response: AiIntentCandidateResponse,
): AiIntentCandidateResponse {
  if (response.requestId !== request.requestId) {
    throw new TypeError('AI intent response requestId does not match the request');
  }
  if (
    response.candidateIntentId !== null &&
    !request.allowedIntents.some((intent) => intent.intentId === response.candidateIntentId)
  ) {
    throw new TypeError(`AI intent candidate ${response.candidateIntentId} is not allowed`);
  }
  return response;
}

export function parseAiDialogueRequest(value: unknown): AiDialogueRequest {
  const context = 'AiDialogueRequest';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'chapterId',
      'actId',
      'sceneId',
      'speakerId',
      'turnKind',
      'candidateId',
      'visibleFacts',
      'speakerContext',
      'playerText',
      'maxCharacters',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_DIALOGUE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  const base = {
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    ...parseLocation(object, context),
    turnKind: readEnum(object.turnKind, AI_DIALOGUE_TURN_KINDS, `${context}.turnKind`),
    candidateId: stableId.interactionCandidate(object.candidateId),
    speakerContext: parseAiSpeakerContext(object.speakerContext),
    maxCharacters: readInteger(object.maxCharacters, `${context}.maxCharacters`, {
      min: 40,
      max: 800,
    }),
  };
  if (object.playerText === undefined) return base;
  if (base.turnKind === 'ambient_idle') {
    throw new TypeError(`${context}.playerText is forbidden for an ambient idle turn`);
  }
  return {
    ...base,
    playerText: readString(object.playerText, `${context}.playerText`, {
      minLength: 1,
      maxLength: MAX_AI_PLAYER_TEXT_LENGTH,
    }),
  };
}

function parseDialogueLine(value: unknown): AiDialogueLine {
  const context = 'AiDialogueResponse.line';
  const object = readObject(value, context);
  assertExactKeys(object, ['speakerId', 'text', 'emotion', 'citedFactIds'], context);
  const citedFactIds = readArray(object.citedFactIds, `${context}.citedFactIds`, {
    maxLength: 16,
  }).map(stableId.fact);
  assertUnique(citedFactIds, `${context}.citedFactIds`);
  return {
    speakerId: stableId.character(object.speakerId),
    text: readString(object.text, `${context}.text`, { minLength: 1, maxLength: 800 }),
    emotion: readEnum(object.emotion, AI_EMOTIONS, `${context}.emotion`),
    citedFactIds,
  };
}

export function parseAiDialogueResponse(value: unknown): AiDialogueResponse {
  const context = 'AiDialogueResponse';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['contractVersion', 'requestId', 'line', 'observableReaction', 'transitionText'],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_DIALOGUE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  return {
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    line: parseDialogueLine(object.line),
    observableReaction: readString(object.observableReaction, `${context}.observableReaction`, {
      minLength: 1,
      maxLength: 160,
    }),
    transitionText:
      object.transitionText === null
        ? null
        : readString(object.transitionText, `${context}.transitionText`, {
            minLength: 1,
            maxLength: 240,
          }),
  };
}

export function assertAiDialogueResponseMatchesRequest(
  request: AiDialogueRequest,
  response: AiDialogueResponse,
): AiDialogueResponse {
  if (response.requestId !== request.requestId) {
    throw new TypeError('AI dialogue response requestId does not match the request');
  }
  if (response.line.speakerId !== request.speakerId) {
    throw new TypeError('AI dialogue response speaker does not match the request');
  }
  if (response.line.text.length > request.maxCharacters) {
    throw new RangeError('AI dialogue response exceeds request maxCharacters');
  }
  const visibleFactIds = new Set(request.visibleFacts.map((fact) => fact.key));
  if (response.line.citedFactIds.some((factId) => !visibleFactIds.has(factId))) {
    throw new TypeError('AI dialogue response cites facts outside the request visible facts');
  }
  return response;
}

export function parseAiDialogueStreamEvent(value: unknown): AiDialogueStreamEvent {
  const context = 'AiDialogueStreamEvent';
  const object = readObject(value, context);
  const type = readEnum(
    object.type,
    ['start', 'text_delta', 'complete'] as const,
    `${context}.type`,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_DIALOGUE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} contract version: ${version}`);
  }
  const requestId = stableId.request(object.requestId);
  if (type === 'start') {
    assertExactKeys(object, ['contractVersion', 'type', 'requestId'], context);
    return { contractVersion: AI_DIALOGUE_CONTRACT_VERSION, type, requestId };
  }
  if (type === 'text_delta') {
    assertExactKeys(object, ['contractVersion', 'type', 'requestId', 'text'], context);
    return {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type,
      requestId,
      text: readString(object.text, `${context}.text`, { minLength: 1, maxLength: 160 }),
    };
  }
  assertExactKeys(object, ['contractVersion', 'type', 'requestId', 'response'], context);
  return {
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    type,
    requestId,
    response: parseAiDialogueResponse(object.response),
  };
}
