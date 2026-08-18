import type { ActId, ChapterId, CharacterId, DomainEventId, DutyId, RoleId, SceneId } from './ids';
import type { JsonValue } from './json';
import type { WorldCampaignState } from './world-campaign';

export const WORLD_STATE_SCHEMA_VERSION = 8 as const;
export const WORLD_EVENT_BEAT_PHASES = ['current_scene', 'action_result'] as const;
export const WORLD_EVENT_BEAT_KINDS = [
  'player_input',
  'dialogue',
  'stage_direction',
  'ambient_voice',
  'system',
] as const;
export const WORLD_PAUSE_REASONS = [
  'player',
  'ai_failure',
  'invalid_proposal',
  'invalid_arbitration',
] as const;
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
export const WORLD_RELATIONSHIP_ATTITUDES = [
  'neutral',
  'receptive',
  'wary',
  'irritated',
  'hostile',
] as const;
export const WORLD_KNOWLEDGE_SOURCE_KINDS = ['inherited', 'observed', 'reported'] as const;
export const WORLD_INTENTION_URGENCIES = ['low', 'normal', 'high'] as const;
export const WORLD_INTENTION_STATUSES = ['active', 'suspended', 'fulfilled', 'abandoned'] as const;
export const WORLD_COMMITMENT_STATUSES = ['active', 'fulfilled', 'released', 'broken'] as const;
export const WORLD_MATTER_STATUSES = ['open', 'resolved', 'abandoned'] as const;
export const WORLD_INTERACTION_STAGES = [
  'awaiting_arbitration',
  'awaiting_reactions',
  'awaiting_scene_action',
] as const;
export const WORLD_INTERACTION_TURN_ROLES = [
  'primary',
  'interjector',
  'followup',
  'scene_lead',
] as const;
export const WORLD_INTERACTION_OBLIGATION_KINDS = [
  'answer',
  'decide',
  'perform',
  'acknowledge',
  'respond',
] as const;
export const WORLD_INTERACTION_OBLIGATION_RESOLUTIONS = [
  'answered',
  'accepted_by_action',
  'refused',
  'deferred',
  'silence',
] as const;
export const WORLD_INTERACTION_OBLIGATION_STATUSES = ['open', 'resolved', 'expired'] as const;
export const WORLD_ARBITRATION_REASONS = [
  'addressed',
  'recent_exchange',
  'protective_reaction',
  'authority_duty',
  'expertise',
  'emotional_pressure',
  'continuity_obligation',
] as const;
export const WORLD_SCENE_CONTINUATIONS = ['hold', 'may', 'continue'] as const;
export const WORLD_RESPONSE_EXPECTATIONS = ['required', 'optional', 'none'] as const;
export const WORLD_INTERACTION_SPEECH_ACTS = [
  'question',
  'request',
  'proposal',
  'action',
  'statement',
  'acknowledgement',
  'emotion',
  'unclear',
] as const;
export const WORLD_EVENT_TURN_ROLES = [
  'player_input',
  'primary_response',
  'observer_reaction',
  'followup_response',
  'scene_action',
  'autonomous',
] as const;
export const WORLD_EVENT_VISIBILITIES = ['character_experience', 'reader_interlude'] as const;

export type WorldPauseReason = (typeof WORLD_PAUSE_REASONS)[number];
export type WorldCharacterMemoryDepth = (typeof WORLD_CHARACTER_MEMORY_DEPTHS)[number];
export type WorldTrustEvidenceKind = (typeof WORLD_TRUST_EVIDENCE_KINDS)[number];
export type WorldEventKind = (typeof WORLD_EVENT_KINDS)[number];
export type HistoryAttractorStatus = (typeof HISTORY_ATTRACTOR_STATUSES)[number];
export type WorldRelationshipAttitude = (typeof WORLD_RELATIONSHIP_ATTITUDES)[number];
export type WorldKnowledgeSourceKind = (typeof WORLD_KNOWLEDGE_SOURCE_KINDS)[number];
export type WorldIntentionUrgency = (typeof WORLD_INTENTION_URGENCIES)[number];
export type WorldIntentionStatus = (typeof WORLD_INTENTION_STATUSES)[number];
export type WorldCommitmentStatus = (typeof WORLD_COMMITMENT_STATUSES)[number];
export type WorldMatterStatus = (typeof WORLD_MATTER_STATUSES)[number];
export type WorldInteractionStage = (typeof WORLD_INTERACTION_STAGES)[number];
export type WorldInteractionTurnRole = (typeof WORLD_INTERACTION_TURN_ROLES)[number];
export type WorldInteractionObligationKind = (typeof WORLD_INTERACTION_OBLIGATION_KINDS)[number];
export type WorldInteractionObligationResolution =
  (typeof WORLD_INTERACTION_OBLIGATION_RESOLUTIONS)[number];
export type WorldInteractionObligationStatus =
  (typeof WORLD_INTERACTION_OBLIGATION_STATUSES)[number];
export type WorldArbitrationReason = (typeof WORLD_ARBITRATION_REASONS)[number];
export type WorldSceneContinuation = (typeof WORLD_SCENE_CONTINUATIONS)[number];
export type WorldResponseExpectation = (typeof WORLD_RESPONSE_EXPECTATIONS)[number];
export type WorldInteractionSpeechAct = (typeof WORLD_INTERACTION_SPEECH_ACTS)[number];
export type WorldEventTurnRole = (typeof WORLD_EVENT_TURN_ROLES)[number];
export type WorldEventBeatPhase = (typeof WORLD_EVENT_BEAT_PHASES)[number];
export type WorldEventVisibility = (typeof WORLD_EVENT_VISIBILITIES)[number];

export interface WorldKnowledgeState {
  readonly knowledgeId: string;
  readonly factId: string;
  readonly sourceKind: WorldKnowledgeSourceKind;
  readonly sourceEventId: DomainEventId | null;
}

export interface WorldIntentionState {
  readonly intentionId: string;
  readonly summary: string;
  readonly urgency: WorldIntentionUrgency;
  readonly status: WorldIntentionStatus;
  readonly sourceEventId: DomainEventId | null;
}

export interface WorldCommitmentState {
  readonly commitmentId: string;
  readonly summary: string;
  readonly madeToCharacterId: CharacterId | 'player';
  readonly status: WorldCommitmentStatus;
  readonly sourceEventId: DomainEventId;
  readonly resolutionEventId: DomainEventId | null;
}

export interface WorldUnresolvedMatterState {
  readonly matterId: string;
  readonly summary: string;
  readonly status: WorldMatterStatus;
  readonly sourceEventId: DomainEventId;
  readonly resolutionEventId: DomainEventId | null;
  readonly playerVisible: boolean;
}

export interface WorldRelationshipState {
  readonly attitude: WorldRelationshipAttitude;
  readonly sourceEventId: DomainEventId | null;
}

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
  readonly knowledge: readonly WorldKnowledgeState[];
  readonly intentions: readonly WorldIntentionState[];
  readonly commitments: readonly WorldCommitmentState[];
  readonly unresolvedMatters: readonly WorldUnresolvedMatterState[];
  readonly relationshipToPlayer: WorldRelationshipState;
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
  /** Reader interludes are visible to the real player but never grant character knowledge. */
  readonly visibility: WorldEventVisibility;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly audienceCharacterIds: readonly (CharacterId | 'player')[];
  readonly actionTag: string;
  readonly beats: readonly WorldEventBeat[];
  /**
   * The book leaf on which this accepted event originally occurred. Optional for early v7 saves;
   * newly accepted events persist it so later acts never re-home old prose under the current act.
   */
  readonly sceneContext?: {
    readonly actId: ActId;
    readonly sceneId: SceneId;
    readonly locationId: string;
  };
  /** The accepted destination, persisted so historical pages can restore their scene context. */
  readonly destinationLocationId: string | null;
  /** Characters whose visible encounter is first established by this accepted event. */
  readonly establishedCharacterIds: readonly CharacterId[];
  readonly interactionId: string | null;
  readonly rootEventId: DomainEventId | null;
  readonly turnRole: WorldEventTurnRole;
  /** Set by semantic arbitration for player events; absent in saves written before this field. */
  readonly campaignEvidenceCandidate?: boolean;
}

interface WorldEventTextBeat {
  readonly phase: WorldEventBeatPhase;
  readonly text: string;
}

export interface WorldEventPlayerInputBeat extends WorldEventTextBeat {
  readonly kind: 'player_input';
}

export interface WorldEventDialogueBeat extends WorldEventTextBeat {
  readonly kind: 'dialogue';
  readonly speakerId: CharacterId;
  readonly addressedCharacterIds: readonly (CharacterId | 'player')[];
  readonly delivery?: string;
}

export interface WorldEventStageDirectionBeat extends WorldEventTextBeat {
  readonly kind: 'stage_direction';
}

export interface WorldEventAmbientVoiceBeat extends WorldEventTextBeat {
  readonly kind: 'ambient_voice';
  readonly sourceLabel: string;
}

export interface WorldEventSystemBeat extends WorldEventTextBeat {
  readonly kind: 'system';
}

export type WorldEventBeat =
  | WorldEventPlayerInputBeat
  | WorldEventDialogueBeat
  | WorldEventStageDirectionBeat
  | WorldEventAmbientVoiceBeat
  | WorldEventSystemBeat;

export interface WorldInteractionObligation {
  readonly obligationId: string;
  readonly sourceEventId: DomainEventId;
  readonly kind: WorldInteractionObligationKind;
  readonly targetCharacterIds: readonly CharacterId[];
  readonly resolvedTargetCharacterIds: readonly CharacterId[];
  readonly resolutionEventIds: readonly DomainEventId[];
  /** Aligned with resolvedTargetCharacterIds and resolutionEventIds. */
  readonly resolutionKinds: readonly WorldInteractionObligationResolution[];
  readonly status: WorldInteractionObligationStatus;
  readonly summary: string;
}

export interface WorldInteractionTurn {
  readonly actorId: CharacterId;
  readonly role: WorldInteractionTurnRole;
  readonly reason: WorldArbitrationReason;
}

export interface WorldActiveInteraction {
  readonly interactionId: string;
  readonly triggerEventId: DomainEventId;
  readonly stage: WorldInteractionStage;
  readonly plannedTurns: readonly WorldInteractionTurn[];
  readonly completedActorIds: readonly CharacterId[];
  readonly sceneActionCommitted: boolean;
  /** Structured by arbitration; never inferred from player wording in the domain. */
  readonly playerActionRequested: boolean;
  /** Null only before arbitration or while loading an older interrupted interaction. */
  readonly speechAct: WorldInteractionSpeechAct | null;
  /** A transient player need, independent from whether the scene may continue. */
  readonly playerNeedsOrientation: boolean;
  /** The public event this response should actually address, which may predate the trigger. */
  readonly focusEventId: DomainEventId;
  /** Null before arbitration; afterwards records whether evidence assessment is applicable. */
  readonly contributionPotential: boolean | null;
  readonly responseNeed: WorldResponseExpectation;
  readonly sceneContinuation: WorldSceneContinuation;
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
  readonly activeInteraction: WorldActiveInteraction | null;
  readonly interactionObligations: readonly WorldInteractionObligation[];
  readonly campaign: WorldCampaignState;
}
