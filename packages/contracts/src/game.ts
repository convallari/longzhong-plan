import type {
  ActionId,
  ActId,
  ChapterId,
  CharacterId,
  CommandId,
  DomainEventId,
  DutyId,
  EvaluationId,
  EvaluationLevelId,
  FactId,
  IntentId,
  MatterId,
  MemoryId,
  MemorySemanticId,
  RoleId,
  SceneId,
  TopicId,
} from './ids';
import { parseStableId, stableId } from './ids';
import type { JsonValue } from './json';
import { parseJsonValue } from './json';
import type { MiniGameResult } from './minigame';
import { parseMiniGameResult } from './minigame';
import type { PlainObject } from './validation';
import { assertExactKeys, readEnum, readInteger, readObject, readString } from './validation';

export const GAME_STATE_SCHEMA_VERSION = 2 as const;
export const KNOWLEDGE_SOURCES = ['witnessed', 'told', 'inferred'] as const;
export const MEMORY_SALIENCE_LEVELS = ['low', 'normal', 'high'] as const;
export const MEMORY_RELATION_KINDS = [
  'supplements',
  'corrects',
  'fulfills',
  'violates',
  'reconsiders',
] as const;
export const OPEN_MATTER_KINDS = ['question', 'follow_up', 'continuity'] as const;
export const GAME_ACTION_TYPES = [
  'choose',
  'submit_free_text',
  'confirm_intent',
  'complete_minigame',
] as const;
export const MAX_GAME_ACTION_PLAYER_TEXT_LENGTH = 4_096 as const;

export type KnowledgeSource = (typeof KNOWLEDGE_SOURCES)[number];
export type MemorySalience = (typeof MEMORY_SALIENCE_LEVELS)[number];
export type MemoryRelationKind = (typeof MEMORY_RELATION_KINDS)[number];
export type OpenMatterKind = (typeof OPEN_MATTER_KINDS)[number];
export type GameActionType = (typeof GAME_ACTION_TYPES)[number];

export type Knower =
  { readonly kind: 'player' } | { readonly kind: 'character'; readonly characterId: CharacterId };

export interface KnowledgeRecord {
  readonly knower: Knower;
  readonly factId: FactId;
  readonly source: KnowledgeSource;
  readonly sourceEventId: DomainEventId;
  readonly acquiredSequence: number;
}

export interface CharacterEvaluation {
  readonly evaluationId: EvaluationId;
  readonly levelId: EvaluationLevelId;
  readonly evidenceMemoryIds: readonly MemoryId[];
  readonly updatedSequence: number;
}

export interface CharacterState {
  readonly characterId: CharacterId;
  readonly evaluations: readonly CharacterEvaluation[];
}

export type CharacterMemoryEffect =
  | { readonly kind: 'knowledge_acquired'; readonly factId: FactId }
  | {
      readonly kind: 'evaluation_set';
      readonly evaluationId: EvaluationId;
      readonly levelId: EvaluationLevelId;
    }
  | { readonly kind: 'matter_opened'; readonly matterId: MatterId }
  | { readonly kind: 'matter_resolved'; readonly matterId: MatterId };

export interface CharacterMemoryEvent {
  readonly memoryId: MemoryId;
  readonly characterId: CharacterId;
  readonly sourceEventId: DomainEventId;
  readonly contentVersion: string;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly semanticId: MemorySemanticId;
  readonly topicIds: readonly TopicId[];
  readonly salience: MemorySalience;
  readonly sequence: number;
  readonly relation: null | {
    readonly kind: MemoryRelationKind;
    readonly targetMemoryId: MemoryId;
  };
  readonly effects: readonly CharacterMemoryEffect[];
}

export interface OpenMatter {
  readonly matterId: MatterId;
  readonly characterId: CharacterId;
  readonly kind: OpenMatterKind;
  readonly topicId: TopicId;
  readonly openedByMemoryId: MemoryId;
  readonly dueSceneId: SceneId | null;
}

export interface PlayerState {
  readonly roleId: RoleId | null;
  readonly dutyIds: readonly DutyId[];
}

export interface GameState {
  readonly schemaVersion: typeof GAME_STATE_SCHEMA_VERSION;
  readonly contentVersion: string;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly confirmedFacts: Readonly<Record<string, JsonValue>>;
  readonly consumedActionIds: readonly ActionId[];
  readonly processedCommandIds: readonly CommandId[];
  readonly playerState: PlayerState;
  readonly knowledge: readonly KnowledgeRecord[];
  readonly characterStates: readonly CharacterState[];
  readonly memories: readonly CharacterMemoryEvent[];
  readonly openMatters: readonly OpenMatter[];
  readonly sequence: number;
}

export type GameAction =
  | {
      readonly type: 'choose';
      readonly clientActionId: CommandId;
      readonly actionId: ActionId;
    }
  | {
      readonly type: 'submit_free_text';
      readonly clientActionId: CommandId;
      readonly actionId: ActionId;
      readonly playerText: string;
    }
  | {
      readonly type: 'confirm_intent';
      readonly clientActionId: CommandId;
      readonly actionId: ActionId;
      readonly intentId: IntentId;
    }
  | {
      readonly type: 'complete_minigame';
      readonly clientActionId: CommandId;
      readonly result: MiniGameResult;
    };

export interface DomainEvent {
  readonly eventId: DomainEventId;
  readonly sequence: number;
  readonly type: string;
  readonly payload: JsonValue;
}

function parseChooseAction(object: PlainObject): GameAction {
  assertExactKeys(object, ['type', 'clientActionId', 'actionId'], 'GameAction');
  return {
    type: 'choose',
    clientActionId: stableId.command(object.clientActionId),
    actionId: stableId.action(object.actionId),
  };
}

function parseFreeTextAction(object: PlainObject): GameAction {
  assertExactKeys(object, ['type', 'clientActionId', 'actionId', 'playerText'], 'GameAction');
  return {
    type: 'submit_free_text',
    clientActionId: stableId.command(object.clientActionId),
    actionId: stableId.action(object.actionId),
    playerText: readString(object.playerText, 'GameAction.playerText', {
      maxLength: MAX_GAME_ACTION_PLAYER_TEXT_LENGTH,
    }),
  };
}

function parseConfirmedIntentAction(object: PlainObject): GameAction {
  assertExactKeys(object, ['type', 'clientActionId', 'actionId', 'intentId'], 'GameAction');
  return {
    type: 'confirm_intent',
    clientActionId: stableId.command(object.clientActionId),
    actionId: stableId.action(object.actionId),
    intentId: stableId.intent(object.intentId),
  };
}

function parseCompletedMiniGameAction(object: PlainObject): GameAction {
  assertExactKeys(object, ['type', 'clientActionId', 'result'], 'GameAction');
  return {
    type: 'complete_minigame',
    clientActionId: stableId.command(object.clientActionId),
    result: parseMiniGameResult(object.result),
  };
}

export function parseGameAction(value: unknown): GameAction {
  const object = readObject(value, 'GameAction');
  const type = readEnum(object.type, GAME_ACTION_TYPES, 'GameAction.type');

  if (type === 'choose') {
    return parseChooseAction(object);
  }
  if (type === 'submit_free_text') {
    return parseFreeTextAction(object);
  }
  if (type === 'confirm_intent') {
    return parseConfirmedIntentAction(object);
  }
  return parseCompletedMiniGameAction(object);
}

export function parseDomainEvent(value: unknown): DomainEvent {
  const object = readObject(value, 'DomainEvent');
  assertExactKeys(object, ['eventId', 'sequence', 'type', 'payload'], 'DomainEvent');

  return {
    eventId: stableId.domainEvent(object.eventId),
    sequence: readInteger(object.sequence, 'DomainEvent.sequence', { min: 0 }),
    type: parseStableId<string>(object.type, 'DomainEvent.type'),
    payload: parseJsonValue(object.payload, 'DomainEvent.payload'),
  };
}

export interface AiCue {
  readonly speakerId: CharacterId;
  readonly intentId: IntentId;
  readonly visibleFactIds: readonly FactId[];
}

export interface DomainDecision {
  readonly accepted: boolean;
  readonly state: GameState;
  readonly events: readonly DomainEvent[];
  readonly aiCue: AiCue | null;
}
