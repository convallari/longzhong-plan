import { readString } from './validation';

type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type ChapterId = Brand<string, 'ChapterId'>;
export type ActId = Brand<string, 'ActId'>;
export type SceneId = Brand<string, 'SceneId'>;
export type ActionId = Brand<string, 'ActionId'>;
export type AssetId = Brand<string, 'AssetId'>;
export type CharacterId = Brand<string, 'CharacterId'>;
export type CommandId = Brand<string, 'CommandId'>;
export type DomainEventId = Brand<string, 'DomainEventId'>;
export type DutyId = Brand<string, 'DutyId'>;
export type EvaluationId = Brand<string, 'EvaluationId'>;
export type EvaluationLevelId = Brand<string, 'EvaluationLevelId'>;
export type FactId = Brand<string, 'FactId'>;
export type IntentId = Brand<string, 'IntentId'>;
export type InteractionCandidateId = Brand<string, 'InteractionCandidateId'>;
export type MatterId = Brand<string, 'MatterId'>;
export type MemoryId = Brand<string, 'MemoryId'>;
export type MemorySemanticId = Brand<string, 'MemorySemanticId'>;
export type MiniGameId = Brand<string, 'MiniGameId'>;
export type RequestId = Brand<string, 'RequestId'>;
export type RoleId = Brand<string, 'RoleId'>;
export type RunId = Brand<string, 'RunId'>;
export type SaveSlotId = Brand<string, 'SaveSlotId'>;
export type TopicId = Brand<string, 'TopicId'>;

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
  asset: (value: unknown): AssetId => parseStableId<`AssetId`>(value, 'assetId'),
  character: (value: unknown): CharacterId => parseStableId<`CharacterId`>(value, 'characterId'),
  command: (value: unknown): CommandId => parseStableId<`CommandId`>(value, 'commandId'),
  domainEvent: (value: unknown): DomainEventId =>
    parseStableId<`DomainEventId`>(value, 'domainEventId'),
  duty: (value: unknown): DutyId => parseStableId<`DutyId`>(value, 'dutyId'),
  evaluation: (value: unknown): EvaluationId =>
    parseStableId<`EvaluationId`>(value, 'evaluationId'),
  evaluationLevel: (value: unknown): EvaluationLevelId =>
    parseStableId<`EvaluationLevelId`>(value, 'evaluationLevelId'),
  fact: (value: unknown): FactId => parseStableId<`FactId`>(value, 'factId'),
  intent: (value: unknown): IntentId => parseStableId<`IntentId`>(value, 'intentId'),
  interactionCandidate: (value: unknown): InteractionCandidateId =>
    parseStableId<`InteractionCandidateId`>(value, 'interactionCandidateId'),
  matter: (value: unknown): MatterId => parseStableId<`MatterId`>(value, 'matterId'),
  memory: (value: unknown): MemoryId => parseStableId<`MemoryId`>(value, 'memoryId'),
  memorySemantic: (value: unknown): MemorySemanticId =>
    parseStableId<`MemorySemanticId`>(value, 'memorySemanticId'),
  minigame: (value: unknown): MiniGameId => parseStableId<`MiniGameId`>(value, 'minigameId'),
  request: (value: unknown): RequestId => parseStableId<`RequestId`>(value, 'requestId'),
  role: (value: unknown): RoleId => parseStableId<`RoleId`>(value, 'roleId'),
  run: (value: unknown): RunId => parseStableId<`RunId`>(value, 'runId'),
  saveSlot: (value: unknown): SaveSlotId => parseStableId<`SaveSlotId`>(value, 'slotId'),
  topic: (value: unknown): TopicId => parseStableId<`TopicId`>(value, 'topicId'),
};
