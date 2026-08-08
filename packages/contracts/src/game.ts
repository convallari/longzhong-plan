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
  MatterId,
  MemoryId,
  MemorySemanticId,
  RoleId,
  SceneId,
  TopicId,
} from './ids';
import type { JsonValue } from './json';
import type { MiniGameResult } from './minigame';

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

export type KnowledgeSource = (typeof KNOWLEDGE_SOURCES)[number];
export type MemorySalience = (typeof MEMORY_SALIENCE_LEVELS)[number];
export type MemoryRelationKind = (typeof MEMORY_RELATION_KINDS)[number];
export type OpenMatterKind = (typeof OPEN_MATTER_KINDS)[number];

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
      readonly clientActionId: string;
      readonly actionId: ActionId;
    }
  | {
      readonly type: 'submit_free_text';
      readonly clientActionId: string;
      readonly actionId: ActionId;
      readonly playerText: string;
    }
  | {
      readonly type: 'complete_minigame';
      readonly clientActionId: string;
      readonly result: MiniGameResult;
    };

export interface DomainEvent {
  readonly sequence: number;
  readonly type: string;
  readonly payload: JsonValue;
}

export interface AiCue {
  readonly intent: string;
  readonly visibleFactKeys: readonly string[];
}

export interface DomainDecision {
  readonly accepted: boolean;
  readonly state: GameState;
  readonly events: readonly DomainEvent[];
  readonly aiCue: AiCue | null;
}
