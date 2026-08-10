import type { ActId, ChapterId, CharacterId, DomainEventId, DutyId, RoleId, SceneId } from './ids';
import type { JsonValue } from './json';

export const WORLD_STATE_SCHEMA_VERSION = 3 as const;
export const WORLD_PAUSE_REASONS = ['player', 'ai_failure', 'invalid_proposal'] as const;
export const WORLD_CHARACTER_MEMORY_DEPTHS = ['core', 'supporting', 'transient'] as const;
export const WORLD_TRUST_EVIDENCE_KINDS = [
  'kept_promise',
  'accurate_report',
  'overreach',
  'deception',
  'repair',
  'considered_expression',
] as const;
export const WORLD_EVENT_KINDS = [
  'player_utterance',
  'player_action',
  'npc_utterance',
  'npc_action',
  'environment',
  'history_bridge',
  'history_anchor',
] as const;
export const HISTORY_ATTRACTOR_STATUSES = ['pending', 'bridging', 'satisfied'] as const;

export type WorldPauseReason = (typeof WORLD_PAUSE_REASONS)[number];
export type WorldCharacterMemoryDepth = (typeof WORLD_CHARACTER_MEMORY_DEPTHS)[number];
export type WorldTrustEvidenceKind = (typeof WORLD_TRUST_EVIDENCE_KINDS)[number];
export type WorldEventKind = (typeof WORLD_EVENT_KINDS)[number];
export type HistoryAttractorStatus = (typeof HISTORY_ATTRACTOR_STATUSES)[number];

export interface WorldBeliefState {
  readonly beliefId: string;
  readonly proposition: string;
  readonly confidence: number;
  readonly evidenceEventIds: readonly DomainEventId[];
  readonly contradictionEventIds: readonly DomainEventId[];
  readonly updatedRevision: number;
}

export interface WorldTrustEvidence {
  readonly evidenceId: string;
  readonly kind: WorldTrustEvidenceKind;
  readonly sourceEventId: DomainEventId;
  readonly summary: string;
  readonly delta: number;
  readonly resultingTrust: number;
}

export interface WorldCharacterState {
  readonly characterId: CharacterId;
  readonly locationId: string;
  readonly present: boolean;
  readonly memoryDepth: WorldCharacterMemoryDepth;
  readonly trustToPlayer: number;
  readonly trustEvidence: readonly WorldTrustEvidence[];
  readonly beliefs: readonly WorldBeliefState[];
  readonly goals: readonly string[];
  readonly emotionalState: string;
  readonly memoryEventIds: readonly DomainEventId[];
  readonly nextDecisionAtMs: number;
}

export interface WorldLocationState {
  readonly locationId: string;
  readonly label: string;
  readonly description: string;
  readonly tags: readonly string[];
}

export interface WorldEvent {
  readonly eventId: DomainEventId;
  readonly revision: number;
  readonly occurredAtMs: number;
  readonly kind: WorldEventKind;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly audienceCharacterIds: readonly CharacterId[];
  readonly actionTag: string;
  readonly publicText: string;
  readonly observableAction: string | null;
}

export interface HistoryAttractorProgress {
  readonly attractorId: string;
  readonly status: HistoryAttractorStatus;
  readonly pressure: number;
  readonly satisfiedByEventId: DomainEventId | null;
}

export interface WorldPlayerState {
  readonly roleId: RoleId;
  readonly locationId: string;
  readonly dutyIds: readonly DutyId[];
}

export interface WorldState {
  readonly schemaVersion: typeof WORLD_STATE_SCHEMA_VERSION;
  readonly contentVersion: string;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly revision: number;
  /** Narrative time advanced by accepted events; it is not a wall-clock display value. */
  readonly simulationTimeMs: number;
  readonly paused: boolean;
  readonly pauseReason: WorldPauseReason | null;
  readonly playerState: WorldPlayerState;
  readonly locations: readonly WorldLocationState[];
  readonly characterStates: readonly WorldCharacterState[];
  readonly facts: Readonly<Record<string, JsonValue>>;
  readonly attractors: readonly HistoryAttractorProgress[];
  readonly eventLog: readonly WorldEvent[];
  readonly processedCommandIds: readonly string[];
}
