import type { ActId, ChapterId, CharacterId, RequestId, SceneId } from './ids';
import { stableId } from './ids';
import type { JsonValue } from './json';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const AI_DIALOGUE_CONTRACT_VERSION = 1 as const;
export const AI_EMOTIONS = ['neutral', 'warm', 'firm', 'concerned', 'surprised'] as const;

export type AiEmotion = (typeof AI_EMOTIONS)[number];

export interface AiVisibleFact {
  readonly key: string;
  readonly value: JsonValue;
  readonly disclosure: 'public' | 'player_supplied' | 'confirmed_result';
}

export interface AiDialogueRequest {
  readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly speakerId: CharacterId;
  readonly intent: string;
  readonly visibleFacts: readonly AiVisibleFact[];
  readonly playerText?: string;
  readonly maxCharacters: number;
}

export interface AiDialogueLine {
  readonly speakerId: CharacterId;
  readonly text: string;
  readonly emotion: AiEmotion;
}

export interface AiDialogueResponse {
  readonly contractVersion: typeof AI_DIALOGUE_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly lines: readonly AiDialogueLine[];
  readonly transitionText?: string;
}

function parseLine(value: unknown, index: number): AiDialogueLine {
  const context = `AiDialogueResponse.lines[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['speakerId', 'text', 'emotion'], context);

  return {
    speakerId: stableId.character(object.speakerId),
    text: readString(object.text, `${context}.text`, { minLength: 1, maxLength: 800 }),
    emotion: readEnum(object.emotion, AI_EMOTIONS, `${context}.emotion`),
  };
}

export function parseAiDialogueResponse(value: unknown): AiDialogueResponse {
  const object = readObject(value, 'AiDialogueResponse');
  assertExactKeys(
    object,
    ['contractVersion', 'requestId', 'lines', 'transitionText'],
    'AiDialogueResponse',
  );

  const version = readInteger(object.contractVersion, 'AiDialogueResponse.contractVersion');
  if (version !== AI_DIALOGUE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported AiDialogueResponse contract version: ${version}`);
  }

  const lines = readArray(object.lines, 'AiDialogueResponse.lines', {
    minLength: 1,
    maxLength: 6,
  }).map(parseLine);
  const base = {
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    lines,
  };

  if (object.transitionText === undefined) {
    return base;
  }

  return {
    ...base,
    transitionText: readString(object.transitionText, 'AiDialogueResponse.transitionText', {
      minLength: 1,
      maxLength: 1_200,
    }),
  };
}
