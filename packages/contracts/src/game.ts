import type { ActionId, ActId, ChapterId, SceneId } from './ids';
import type { JsonValue } from './json';
import type { MiniGameResult } from './minigame';

export const GAME_STATE_SCHEMA_VERSION = 1 as const;
export const METRIC_KEYS = [
  'war_readiness',
  'liu_bei_trust',
  'zhuge_liang_recognition',
  'officer_cohesion',
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export interface GameState {
  readonly schemaVersion: typeof GAME_STATE_SCHEMA_VERSION;
  readonly contentVersion: string;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly metrics: Readonly<Record<MetricKey, number>>;
  readonly confirmedFacts: Readonly<Record<string, JsonValue>>;
  readonly consumedActionIds: readonly ActionId[];
  readonly activeRoleId: string | null;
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
