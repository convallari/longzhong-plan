import { readString } from './validation';

type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type ChapterId = Brand<string, 'ChapterId'>;
export type ActId = Brand<string, 'ActId'>;
export type SceneId = Brand<string, 'SceneId'>;
export type ActionId = Brand<string, 'ActionId'>;
export type CharacterId = Brand<string, 'CharacterId'>;
export type MiniGameId = Brand<string, 'MiniGameId'>;
export type RequestId = Brand<string, 'RequestId'>;
export type RunId = Brand<string, 'RunId'>;
export type SaveSlotId = Brand<string, 'SaveSlotId'>;

const STABLE_ID_PATTERN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;

export function parseStableId<Name extends string>(
  value: unknown,
  context: string,
): Brand<string, Name> {
  const text = readString(value, context, { minLength: 1, maxLength: 80 });

  if (!STABLE_ID_PATTERN.test(text)) {
    throw new TypeError(
      `${context} must use lowercase ASCII segments separated by '.', '_' or '-'`,
    );
  }

  return text as Brand<string, Name>;
}

export const stableId = {
  chapter: (value: unknown): ChapterId => parseStableId<`ChapterId`>(value, 'chapterId'),
  act: (value: unknown): ActId => parseStableId<`ActId`>(value, 'actId'),
  scene: (value: unknown): SceneId => parseStableId<`SceneId`>(value, 'sceneId'),
  action: (value: unknown): ActionId => parseStableId<`ActionId`>(value, 'actionId'),
  character: (value: unknown): CharacterId => parseStableId<`CharacterId`>(value, 'characterId'),
  minigame: (value: unknown): MiniGameId => parseStableId<`MiniGameId`>(value, 'minigameId'),
  request: (value: unknown): RequestId => parseStableId<`RequestId`>(value, 'requestId'),
  run: (value: unknown): RunId => parseStableId<`RunId`>(value, 'runId'),
  saveSlot: (value: unknown): SaveSlotId => parseStableId<`SaveSlotId`>(value, 'slotId'),
};
