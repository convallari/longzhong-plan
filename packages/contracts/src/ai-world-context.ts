import { parseStableId, stableId, type CharacterId } from './ids';
import type { JsonValue } from './json';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';
import type {
  AiWorldActionCompletion,
  AiWorldActionKind,
  AiWorldActionPresentation,
  AiWorldInteractionRole,
  AiWorldBeatPhase,
} from './ai-world';
import type {
  WorldArbitrationReason,
  WorldCommitmentStatus,
  WorldInteractionObligationKind,
  WorldIntentionStatus,
  WorldIntentionUrgency,
  WorldKnowledgeSourceKind,
  WorldMatterStatus,
  WorldRelationshipAttitude,
  WorldEventKind,
  HistoryAttractorStatus,
} from './world';

export interface AiWorldActorBelief {
  readonly beliefId: string;
  readonly proposition: string;
  readonly confidence: number;
}

export interface AiWorldActorKnowledge {
  readonly knowledgeId: string;
  readonly factId: string;
  readonly factValue: JsonValue;
  readonly sourceKind: WorldKnowledgeSourceKind;
}

export interface AiWorldActorIntention {
  readonly intentionId: string;
  readonly summary: string;
  readonly urgency: WorldIntentionUrgency;
  readonly status: WorldIntentionStatus;
}

export interface AiWorldActorCommitment {
  readonly commitmentId: string;
  readonly summary: string;
  readonly status: WorldCommitmentStatus;
}

export interface AiWorldActorMatter {
  readonly matterId: string;
  readonly summary: string;
  readonly status: WorldMatterStatus;
}

export interface AiWorldActorContext {
  readonly characterId: CharacterId;
  readonly displayName: string;
  readonly locationId: string;
  readonly publicRole: string;
  readonly baseRelationToPlayer: string;
  readonly authority: string;
  readonly persona: string;
  readonly values: readonly string[];
  readonly taboos: readonly string[];
  readonly speechStyle: readonly string[];
  readonly addressGuidance: string;
  readonly reactionTraits: readonly string[];
  readonly relationshipAttitude: WorldRelationshipAttitude;
  readonly trustToPlayer: number;
  readonly beliefs: readonly AiWorldActorBelief[];
  readonly knowledge: readonly AiWorldActorKnowledge[];
  readonly intentions: readonly AiWorldActorIntention[];
  readonly commitments: readonly AiWorldActorCommitment[];
  readonly unresolvedMatters: readonly AiWorldActorMatter[];
  readonly emotionalState: string;
  readonly relevantMemories: readonly string[];
}

export const AI_WORLD_RESPONSE_EXPECTATIONS = ['required', 'optional', 'none'] as const;
export const AI_WORLD_ATTRACTOR_STRENGTHS = ['hard', 'elastic'] as const;
export type AiWorldResponseExpectation = (typeof AI_WORLD_RESPONSE_EXPECTATIONS)[number];
export type AiWorldAttractorStrength = (typeof AI_WORLD_ATTRACTOR_STRENGTHS)[number];

export interface AiWorldCurrentAttractorContext {
  readonly attractorId: string;
  readonly strength: AiWorldAttractorStrength;
  readonly status: HistoryAttractorStatus;
  readonly pressure: number;
  readonly label: string;
  readonly bridgeInstruction: string;
  readonly invariantTags: readonly string[];
}

export function parseAiWorldCurrentAttractorContext(
  value: unknown,
): AiWorldCurrentAttractorContext | null {
  if (value === null) return null;
  const context = 'AiWorldEvolutionRequest.currentAttractor';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'attractorId',
      'strength',
      'status',
      'pressure',
      'label',
      'bridgeInstruction',
      'invariantTags',
    ],
    context,
  );
  return {
    attractorId: parseStableId<string>(object.attractorId, `${context}.attractorId`),
    strength: readEnum(object.strength, AI_WORLD_ATTRACTOR_STRENGTHS, `${context}.strength`),
    status: readEnum(object.status, ['pending', 'bridging', 'satisfied'], `${context}.status`),
    pressure: readInteger(object.pressure, `${context}.pressure`, { min: 0, max: 100 }),
    label: readString(object.label, `${context}.label`, { minLength: 1, maxLength: 200 }),
    bridgeInstruction: readString(object.bridgeInstruction, `${context}.bridgeInstruction`, {
      minLength: 1,
      maxLength: 400,
    }),
    invariantTags: readArray(object.invariantTags, `${context}.invariantTags`, {
      maxLength: 20,
    }).map((item, index) =>
      readString(item, `${context}.invariantTags[${index}]`, { minLength: 1, maxLength: 120 }),
    ),
  };
}

export interface AiWorldPresentCharacter {
  readonly characterId: CharacterId;
  readonly displayName: string;
  readonly publicRole: string;
}

export interface AiWorldVisibleEvent {
  readonly eventId: string;
  readonly actorId: string;
  readonly kind: WorldEventKind;
  readonly beats: readonly AiWorldVisibleBeat[];
}

export interface AiWorldStageDirectionBeat {
  readonly kind: 'stage_direction';
  readonly phase: AiWorldBeatPhase;
  /** Every character visibly acting, being observed, or physically positioned in this beat. */
  readonly depictedCharacterIds: readonly (CharacterId | 'player')[];
  readonly text: string;
}

export interface AiWorldDialogueBeat {
  readonly kind: 'dialogue';
  readonly phase: AiWorldBeatPhase;
  readonly speakerId: CharacterId;
  /** Present participants explicitly addressed by this actor. The player is addressable but never an NPC followup candidate. */
  readonly addressedCharacterIds: readonly (CharacterId | 'player')[];
  /** Optional, sparingly used vocal or nonverbal state that changes how the line is read. */
  readonly delivery?: string;
  readonly text: string;
}

export interface AiWorldAmbientVoiceBeat {
  readonly kind: 'ambient_voice';
  readonly phase: AiWorldBeatPhase;
  readonly sourceLabel: string;
  readonly text: string;
}

export type AiWorldPublicBeat =
  AiWorldStageDirectionBeat | AiWorldDialogueBeat | AiWorldAmbientVoiceBeat;

export interface AiWorldPlayerInputBeat {
  readonly kind: 'player_input';
  readonly phase: AiWorldBeatPhase;
  readonly text: string;
}

export interface AiWorldSystemBeat {
  readonly kind: 'system';
  readonly phase: AiWorldBeatPhase;
  readonly text: string;
}

export type AiWorldVisibleBeat = AiWorldPublicBeat | AiWorldPlayerInputBeat | AiWorldSystemBeat;

export interface AiWorldAllowedAction {
  readonly actionTag: string;
  readonly kind: AiWorldActionKind;
  /** Declares the screenplay beat kind that must appear for this action. */
  readonly presentation: AiWorldActionPresentation;
  /** Required actions must visibly finish in this actor turn and cannot hand off a reply. */
  readonly completion: AiWorldActionCompletion;
  readonly description: string;
  readonly allowedLocationIds: readonly string[];
  /** Nearby characters this action may visibly establish before addressing them. */
  readonly establishCharacterIds?: readonly CharacterId[];
  /** A content-owned handoff that the provider must preserve. */
  readonly requiredFollowupCharacterIds?: readonly CharacterId[];
  readonly interactionObligationKind?: WorldInteractionObligationKind | null;
}

export interface AiWorldInteractionContext {
  readonly interactionId: string;
  readonly rootEventId: string;
  readonly role: AiWorldInteractionRole;
  readonly reason: WorldArbitrationReason;
  readonly obligationId: string | null;
  readonly obligationKind: WorldInteractionObligationKind | null;
}

export interface AiWorldFollowupContext {
  readonly eligibleCharacterIds: readonly CharacterId[];
  readonly alreadyScheduledCharacterIds: readonly CharacterId[];
  readonly maxNewResponses: number;
}

export function parseAiWorldFollowupContext(value: unknown): AiWorldFollowupContext {
  const context = 'AiWorldEvolutionRequest.followup';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['eligibleCharacterIds', 'alreadyScheduledCharacterIds', 'maxNewResponses'],
    context,
  );
  const eligibleCharacterIds = readArray(
    object.eligibleCharacterIds,
    `${context}.eligibleCharacterIds`,
    {
      maxLength: 20,
    },
  ).map(stableId.character);
  const alreadyScheduledCharacterIds = readArray(
    object.alreadyScheduledCharacterIds,
    `${context}.alreadyScheduledCharacterIds`,
    { maxLength: 2 },
  ).map(stableId.character);
  if (new Set(eligibleCharacterIds).size !== eligibleCharacterIds.length) {
    throw new TypeError(`${context}.eligibleCharacterIds contains duplicates`);
  }
  if (new Set(alreadyScheduledCharacterIds).size !== alreadyScheduledCharacterIds.length) {
    throw new TypeError(`${context}.alreadyScheduledCharacterIds contains duplicates`);
  }
  return {
    eligibleCharacterIds,
    alreadyScheduledCharacterIds,
    maxNewResponses: readInteger(object.maxNewResponses, `${context}.maxNewResponses`, {
      min: 0,
      max: 2,
    }),
  };
}

export interface AiWorldContinuityCreationIds {
  readonly knowledgeId: string | null;
  readonly intentionId: string | null;
  readonly commitmentId: string | null;
  readonly matterId: string | null;
}
