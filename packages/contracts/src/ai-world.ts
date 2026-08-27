import type { ActId, ChapterId, CharacterId, RequestId, SceneId } from './ids';
import { parseStableId, stableId } from './ids';
import { AI_SCENE_CONTINUATIONS, type AiSceneContinuation } from './ai-scene-arbitration';
import {
  AI_WORLD_ATTRACTOR_STRENGTHS,
  AI_WORLD_RESPONSE_EXPECTATIONS,
  parseAiWorldCurrentAttractorContext,
  parseAiWorldFollowupContext,
} from './ai-world-context';
import type {
  AiWorldActorContext,
  AiWorldAllowedAction,
  AiWorldContinuityCreationIds,
  AiWorldFollowupContext,
  AiWorldInteractionContext,
  AiWorldPresentCharacter,
  AiWorldPublicBeat,
  AiWorldVisibleEvent,
  AiWorldCurrentAttractorContext,
  AiWorldResponseExpectation,
} from './ai-world-context';
import {
  AI_WORLD_BEAT_PHASES,
  AI_WORLD_INTERACTION_ROLES,
  AI_WORLD_VISIBLE_BEAT_KINDS,
  parseAiWorldContinuityCreationIds,
  parseAiWorldInteraction,
  parseAiWorldRequestParticipants,
  parseAiWorldVisibleEvents,
} from './ai-world-request-sections';
export {
  AI_WORLD_BEAT_PHASES,
  AI_WORLD_INTERACTION_ROLES,
  AI_WORLD_MAX_SUPPORTING_ACTORS,
  AI_WORLD_VISIBLE_BEAT_KINDS,
} from './ai-world-request-sections';
export type {
  AiWorldActorBelief,
  AiWorldActorCommitment,
  AiWorldActorContext,
  AiWorldActorIntention,
  AiWorldActorKnowledge,
  AiWorldActorMatter,
  AiWorldAllowedAction,
  AiWorldContinuityCreationIds,
  AiWorldFollowupContext,
  AiWorldInteractionContext,
  AiWorldPresentCharacter,
  AiWorldPublicBeat,
  AiWorldVisibleEvent,
  AiWorldVisibleBeat,
  AiWorldCurrentAttractorContext,
  AiWorldResponseExpectation,
} from './ai-world-context';
import {
  WORLD_INTERACTION_OBLIGATION_KINDS,
  type WorldInteractionObligationKind,
  type WorldInteractionObligationResolution,
  type WorldIntentionUrgency,
  type WorldKnowledgeSourceKind,
  type WorldRelationshipAttitude,
  type WorldTrustEvidenceKind,
} from './world';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const AI_WORLD_EVOLUTION_CONTRACT_VERSION = 13 as const;
export const AI_WORLD_ACTION_KINDS = [
  'speak',
  'act',
  'observe',
  'move',
  'wait',
  'player_action_result',
] as const;
export const AI_WORLD_ACTION_COMPLETIONS = ['open', 'required'] as const;
export const AI_WORLD_ACTION_PRESENTATIONS = ['dialogue', 'stage_direction'] as const;
export const AI_WORLD_BEAT_KINDS = ['dialogue', 'stage_direction', 'ambient_voice'] as const;
export const AI_WORLD_BELIEF_EVIDENCE_KINDS = ['supports', 'contradicts'] as const;
export const AI_WORLD_TURN_MODES = [
  'player_reply',
  'observer_reaction',
  'npc_reply',
  'story_advance',
  'autonomous_action',
] as const;
export const AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS = [
  'none',
  'requested',
  'duty_required',
] as const;
export const AI_WORLD_RESOLUTION_KINDS = [
  'scene_response',
  'world_action_result',
  'player_action_result',
] as const;
export const AI_WORLD_OUTCOME_STATUSES = [
  'success',
  'partial',
  'failed',
  'refused',
  'blocked',
  'needs_clarification',
] as const;
export { AI_WORLD_ATTRACTOR_STRENGTHS, AI_WORLD_RESPONSE_EXPECTATIONS };

export type AiWorldActionKind = (typeof AI_WORLD_ACTION_KINDS)[number];
export type AiWorldActionCompletion = (typeof AI_WORLD_ACTION_COMPLETIONS)[number];
export type AiWorldActionPresentation = (typeof AI_WORLD_ACTION_PRESENTATIONS)[number];
export type AiWorldBeatPhase = (typeof AI_WORLD_BEAT_PHASES)[number];
export type AiWorldBeatKind = (typeof AI_WORLD_BEAT_KINDS)[number];
export type AiWorldVisibleBeatKind = (typeof AI_WORLD_VISIBLE_BEAT_KINDS)[number];
export type AiWorldBeliefEvidenceKind = (typeof AI_WORLD_BELIEF_EVIDENCE_KINDS)[number];
export type AiWorldTurnMode = (typeof AI_WORLD_TURN_MODES)[number];
export type AiWorldInteractionRole = (typeof AI_WORLD_INTERACTION_ROLES)[number];
export type AiWorldPlayerResponseExpectation =
  (typeof AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS)[number];
export type AiWorldResolutionKind = (typeof AI_WORLD_RESOLUTION_KINDS)[number];
export type AiWorldOutcomeStatus = (typeof AI_WORLD_OUTCOME_STATUSES)[number];

export interface AiWorldSceneResolution {
  readonly kind: AiWorldResolutionKind;
  readonly status: AiWorldOutcomeStatus;
}

export interface AiWorldEvolutionRequest {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly worldRevision: number;
  readonly simulationTimeMs: number;
  readonly turnMode: AiWorldTurnMode;
  /** How strongly arbitration expects this bounded micro-scene to advance after responding. */
  readonly sceneContinuation: AiSceneContinuation;
  readonly interaction: AiWorldInteractionContext | null;
  readonly followup: AiWorldFollowupContext;
  readonly actor: AiWorldActorContext;
  /** Other locally approved characters who may speak inside this same bounded micro-scene. */
  readonly supportingActors?: readonly AiWorldSupportingActorContext[];
  /** Locally scheduled responders whose dialogue must appear before this micro-scene may finish. */
  readonly requiredSceneSpeakerIds?: readonly CharacterId[];
  readonly presentCharacters: readonly AiWorldPresentCharacter[];
  readonly encounterableCharacters: readonly AiWorldPresentCharacter[];
  readonly visibleEvents: readonly AiWorldVisibleEvent[];
  readonly replyToEvent: AiWorldVisibleEvent | null;
  readonly responseExpectation: AiWorldResponseExpectation;
  readonly currentAttractor: AiWorldCurrentAttractorContext | null;
  readonly mayAdvanceAttractor: boolean;
  readonly allowedActions: readonly AiWorldAllowedAction[];
  readonly allowedEffects: readonly string[];
  readonly continuityCreationIds: AiWorldContinuityCreationIds;
  readonly constraints: readonly string[];
  readonly playerInput?: string;
  readonly repairOfRequestId: RequestId | null;
}

export interface AiWorldSupportingActorContext {
  readonly actor: AiWorldActorContext;
  readonly interaction: AiWorldInteractionContext | null;
  readonly allowedEffects: readonly string[];
  readonly continuityCreationIds: AiWorldContinuityCreationIds;
}

export interface AiWorldTrustEvidenceProposal {
  readonly kind: WorldTrustEvidenceKind;
  readonly summary: string;
}

export interface AiWorldBeliefUpdateProposal {
  readonly beliefId: string;
  readonly proposition: string;
  readonly confidence: number;
  readonly evidenceKind: AiWorldBeliefEvidenceKind;
}

export interface AiWorldStateTransitionProposal {
  readonly targetId: string;
  readonly status: string;
}

export interface AiWorldIntentionCreationProposal {
  readonly intentionId: string;
  readonly summary: string;
  readonly urgency: WorldIntentionUrgency;
  readonly status: 'active';
}

export interface AiWorldCommitmentCreationProposal {
  readonly commitmentId: string;
  readonly summary: string;
  readonly madeToCharacterId: CharacterId | 'player';
  readonly status: 'active';
}

export interface AiWorldMatterCreationProposal {
  readonly matterId: string;
  readonly summary: string;
  readonly playerVisible: boolean;
  readonly status: 'open';
}

export type AiWorldIntentionUpdateProposal =
  AiWorldStateTransitionProposal | AiWorldIntentionCreationProposal;
export type AiWorldCommitmentUpdateProposal =
  AiWorldStateTransitionProposal | AiWorldCommitmentCreationProposal;
export type AiWorldMatterUpdateProposal =
  AiWorldStateTransitionProposal | AiWorldMatterCreationProposal;

export interface AiWorldKnowledgeProposal {
  readonly knowledgeId: string;
  readonly factId: string;
  readonly sourceKind: WorldKnowledgeSourceKind;
}

export interface AiWorldSupportingActorUpdateProposal {
  readonly actorId: CharacterId;
  readonly interactionObligationResolution: WorldInteractionObligationResolution | null;
  readonly evidence: readonly AiWorldTrustEvidenceProposal[];
  readonly beliefUpdates: readonly AiWorldBeliefUpdateProposal[];
  readonly knowledgeUpdates: readonly AiWorldKnowledgeProposal[];
  readonly intentionUpdates: readonly AiWorldIntentionUpdateProposal[];
  readonly commitmentUpdates: readonly AiWorldCommitmentUpdateProposal[];
  readonly matterUpdates: readonly AiWorldMatterUpdateProposal[];
  readonly relationshipAttitudeUpdate: WorldRelationshipAttitude | null;
  readonly emotionalState: string;
}

export interface AiWorldEvolutionResponse {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly basedOnRevision: number;
  readonly actionTag: string;
  /** One AI-selected in-world result. Local rules validate effects but do not infer intent text. */
  readonly resolution: AiWorldSceneResolution;
  /** Ordered screenplay beats. Every voice, purpose, or scene phase change is a boundary. */
  readonly beats: readonly AiWorldPublicBeat[];
  readonly establishedCharacterIds?: readonly CharacterId[];
  readonly responseRequiredFromCharacterIds: readonly CharacterId[];
  /** Whether this turn deliberately leaves the scene waiting for the player. */
  readonly playerResponseExpectation?: AiWorldPlayerResponseExpectation;
  readonly interactionObligationKind?: WorldInteractionObligationKind | null;
  readonly interactionObligationResolution?: WorldInteractionObligationResolution | null;
  readonly timeAdvanceMs: number;
  readonly evidence: readonly AiWorldTrustEvidenceProposal[];
  readonly beliefUpdates: readonly AiWorldBeliefUpdateProposal[];
  readonly knowledgeUpdates: readonly AiWorldKnowledgeProposal[];
  readonly intentionUpdates: readonly AiWorldIntentionUpdateProposal[];
  readonly commitmentUpdates: readonly AiWorldCommitmentUpdateProposal[];
  readonly matterUpdates: readonly AiWorldMatterUpdateProposal[];
  readonly supportingActorUpdates?: readonly AiWorldSupportingActorUpdateProposal[];
  readonly relationshipAttitudeUpdate: WorldRelationshipAttitude | null;
  readonly emotionalState: string;
  readonly destinationLocationId: string | null;
  readonly nextDecisionInMs: number;
}

const AI_WORLD_REQUEST_KEYS = [
  'contractVersion',
  'requestId',
  'chapterId',
  'actId',
  'sceneId',
  'worldRevision',
  'simulationTimeMs',
  'turnMode',
  'sceneContinuation',
  'interaction',
  'followup',
  'actor',
  'supportingActors',
  'requiredSceneSpeakerIds',
  'presentCharacters',
  'encounterableCharacters',
  'visibleEvents',
  'replyToEvent',
  'responseExpectation',
  'currentAttractor',
  'mayAdvanceAttractor',
  'allowedActions',
  'allowedEffects',
  'continuityCreationIds',
  'constraints',
  'playerInput',
  'repairOfRequestId',
] as const;

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function strings(value: unknown, context: string, maxLength: number, itemMax: number) {
  return readArray(value, context, { maxLength }).map((item, index) =>
    readString(item, `${context}[${index}]`, { minLength: 1, maxLength: itemMax }),
  );
}

function parseAction(value: unknown, index: number): AiWorldAllowedAction {
  const context = `AiWorldEvolutionRequest.allowedActions[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'actionTag',
      'kind',
      'presentation',
      'completion',
      'description',
      'allowedLocationIds',
      'establishCharacterIds',
      'requiredFollowupCharacterIds',
      'interactionObligationKind',
    ],
    context,
  );
  const establishCharacterIds =
    object.establishCharacterIds === undefined
      ? undefined
      : readArray(object.establishCharacterIds, `${context}.establishCharacterIds`, {
          maxLength: 10,
        }).map(stableId.character);
  const requiredFollowupCharacterIds =
    object.requiredFollowupCharacterIds === undefined
      ? undefined
      : readArray(object.requiredFollowupCharacterIds, `${context}.requiredFollowupCharacterIds`, {
          maxLength: 2,
        }).map(stableId.character);
  const kind = readEnum(object.kind, AI_WORLD_ACTION_KINDS, `${context}.kind`);
  const presentation = readEnum(
    object.presentation,
    AI_WORLD_ACTION_PRESENTATIONS,
    `${context}.presentation`,
  );
  return {
    actionTag: id(object.actionTag, `${context}.actionTag`),
    kind,
    presentation,
    completion: readEnum(object.completion, AI_WORLD_ACTION_COMPLETIONS, `${context}.completion`),
    description: readString(object.description, `${context}.description`, {
      minLength: 1,
      maxLength: 300,
    }),
    allowedLocationIds: readArray(object.allowedLocationIds, `${context}.allowedLocationIds`, {
      maxLength: 20,
    }).map((location, locationIndex) =>
      id(location, `${context}.allowedLocationIds[${locationIndex}]`),
    ),
    ...(establishCharacterIds === undefined ? {} : { establishCharacterIds }),
    ...(requiredFollowupCharacterIds === undefined ? {} : { requiredFollowupCharacterIds }),
    ...(object.interactionObligationKind === undefined
      ? {}
      : {
          interactionObligationKind:
            object.interactionObligationKind === null
              ? null
              : readEnum(
                  object.interactionObligationKind,
                  WORLD_INTERACTION_OBLIGATION_KINDS,
                  `${context}.interactionObligationKind`,
                ),
        }),
  };
}

export function parseAiWorldEvolutionRequest(value: unknown): AiWorldEvolutionRequest {
  const context = 'AiWorldEvolutionRequest';
  const object = readObject(value, context);
  assertExactKeys(object, AI_WORLD_REQUEST_KEYS, context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_WORLD_EVOLUTION_CONTRACT_VERSION)
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  const allowedActions = readArray(object.allowedActions, `${context}.allowedActions`, {
    minLength: 1,
    maxLength: 20,
  }).map(parseAction);
  if (new Set(allowedActions.map((item) => item.actionTag)).size !== allowedActions.length)
    throw new TypeError(`${context}.allowedActions contains duplicate action tags`);
  const visibleEvents = parseAiWorldVisibleEvents(object.visibleEvents);
  const participants = parseAiWorldRequestParticipants(object);
  const presentCharacterIds = new Set(
    participants.presentCharacters.map((character) => character.characterId),
  );
  for (const supporting of participants.supportingActors) {
    if (presentCharacterIds.has(supporting.actor.characterId)) continue;
    if (
      allowedActions.some(
        (action) => !action.establishCharacterIds?.includes(supporting.actor.characterId),
      )
    ) {
      throw new TypeError(
        `${context}.supportingActors encounter actor must be established by every allowed action`,
      );
    }
  }
  const base = {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    worldRevision: readInteger(object.worldRevision, `${context}.worldRevision`, { min: 0 }),
    simulationTimeMs: readInteger(object.simulationTimeMs, `${context}.simulationTimeMs`, {
      min: 0,
    }),
    turnMode: readEnum(object.turnMode, AI_WORLD_TURN_MODES, `${context}.turnMode`),
    sceneContinuation: readEnum(
      object.sceneContinuation,
      AI_SCENE_CONTINUATIONS,
      `${context}.sceneContinuation`,
    ),
    interaction: parseAiWorldInteraction(object.interaction),
    followup: parseAiWorldFollowupContext(object.followup),
    ...participants,
    visibleEvents,
    replyToEvent:
      object.replyToEvent === undefined || object.replyToEvent === null
        ? null
        : parseAiWorldVisibleEvents([object.replyToEvent])[0]!,
    responseExpectation: readEnum(
      object.responseExpectation,
      AI_WORLD_RESPONSE_EXPECTATIONS,
      `${context}.responseExpectation`,
    ),
    currentAttractor: parseAiWorldCurrentAttractorContext(object.currentAttractor),
    mayAdvanceAttractor: readBoolean(object.mayAdvanceAttractor, `${context}.mayAdvanceAttractor`),
    allowedActions,
    allowedEffects: strings(object.allowedEffects, `${context}.allowedEffects`, 30, 100),
    continuityCreationIds: parseAiWorldContinuityCreationIds(object.continuityCreationIds),
    constraints: strings(object.constraints, `${context}.constraints`, 30, 400),
    repairOfRequestId:
      object.repairOfRequestId === null ? null : stableId.request(object.repairOfRequestId),
  };
  if (object.playerInput === undefined) return base;
  return {
    ...base,
    playerInput: readString(object.playerInput, `${context}.playerInput`, {
      minLength: 1,
      maxLength: 1_000,
    }),
  };
}
