import type { ActId, ChapterId, CharacterId, RequestId, SceneId } from './ids';
import { parseStableId, stableId } from './ids';
import { parseAiWorldActor, parseAiWorldPresentCharacters } from './ai-world-actor-parser';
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
  AiWorldVisibleBeat,
  AiWorldCurrentAttractorContext,
  AiWorldResponseExpectation,
} from './ai-world-context';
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
  WORLD_ARBITRATION_REASONS,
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

export const AI_WORLD_EVOLUTION_CONTRACT_VERSION = 8 as const;
export const AI_WORLD_ACTION_KINDS = ['speak', 'act', 'observe', 'move', 'wait'] as const;
export const AI_WORLD_ACTION_COMPLETIONS = ['open', 'required'] as const;
export const AI_WORLD_ACTION_PRESENTATIONS = ['dialogue', 'stage_direction'] as const;
export const AI_WORLD_BEAT_PHASES = ['current_scene', 'action_result'] as const;
export const AI_WORLD_BEAT_KINDS = ['dialogue', 'stage_direction', 'ambient_voice'] as const;
export const AI_WORLD_VISIBLE_BEAT_KINDS = [
  'player_input',
  ...AI_WORLD_BEAT_KINDS,
  'system',
] as const;
export const AI_WORLD_BELIEF_EVIDENCE_KINDS = ['supports', 'contradicts'] as const;
export const AI_WORLD_TURN_MODES = [
  'player_reply',
  'observer_reaction',
  'npc_reply',
  'story_advance',
  'autonomous_action',
] as const;
export const AI_WORLD_INTERACTION_ROLES = [
  'primary',
  'interjector',
  'followup',
  'scene_lead',
] as const;
export const AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS = [
  'none',
  'requested',
  'duty_required',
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

export interface AiWorldEvolutionRequest {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly worldRevision: number;
  readonly simulationTimeMs: number;
  readonly turnMode: AiWorldTurnMode;
  readonly interaction: AiWorldInteractionContext | null;
  readonly followup: AiWorldFollowupContext;
  readonly actor: AiWorldActorContext;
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

export interface AiWorldEvolutionResponse {
  readonly contractVersion: typeof AI_WORLD_EVOLUTION_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly basedOnRevision: number;
  readonly actionTag: string;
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
  readonly relationshipAttitudeUpdate: WorldRelationshipAttitude | null;
  readonly emotionalState: string;
  readonly destinationLocationId: string | null;
  /** Echoes the selected required action only when its visible result was completed this turn. */
  readonly completedActionTag: string | null;
  /** Optional declaration that this accepted event satisfies the one current chain attractor. */
  readonly progressionAttractorId: string | null;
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
  'interaction',
  'followup',
  'actor',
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

function parseInteraction(value: unknown): AiWorldInteractionContext | null {
  if (value === null) return null;
  const context = 'AiWorldEvolutionRequest.interaction';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['interactionId', 'rootEventId', 'role', 'reason', 'obligationId', 'obligationKind'],
    context,
  );
  return {
    interactionId: id(object.interactionId, `${context}.interactionId`),
    rootEventId: id(object.rootEventId, `${context}.rootEventId`),
    role: readEnum(object.role, AI_WORLD_INTERACTION_ROLES, `${context}.role`),
    reason: readEnum(object.reason, WORLD_ARBITRATION_REASONS, `${context}.reason`),
    obligationId:
      object.obligationId === undefined || object.obligationId === null
        ? null
        : id(object.obligationId, `${context}.obligationId`),
    obligationKind:
      object.obligationKind === undefined || object.obligationKind === null
        ? null
        : readEnum(
            object.obligationKind,
            WORLD_INTERACTION_OBLIGATION_KINDS,
            `${context}.obligationKind`,
          ),
  };
}

function parseContinuityCreationIds(value: unknown): AiWorldContinuityCreationIds {
  const context = 'AiWorldEvolutionRequest.continuityCreationIds';
  const object = readObject(value, context);
  assertExactKeys(object, ['knowledgeId', 'intentionId', 'commitmentId', 'matterId'], context);
  const optionalId = (field: keyof AiWorldContinuityCreationIds) =>
    object[field] === null ? null : id(object[field], `${context}.${field}`);
  return {
    knowledgeId: optionalId('knowledgeId'),
    intentionId: optionalId('intentionId'),
    commitmentId: optionalId('commitmentId'),
    matterId: optionalId('matterId'),
  };
}

function parseVisibleBeats(value: unknown, context: string): readonly AiWorldVisibleBeat[] {
  return readArray(value, context, { minLength: 1, maxLength: 24 }).map((item, index) => {
    const beatContext = `${context}[${index}]`;
    const beat = readObject(item, beatContext);
    const kind = readEnum(beat.kind, AI_WORLD_VISIBLE_BEAT_KINDS, `${beatContext}.kind`);
    const phase = readEnum(beat.phase, AI_WORLD_BEAT_PHASES, `${beatContext}.phase`);
    const text = readString(beat.text, `${beatContext}.text`, {
      minLength: 1,
      maxLength: 2_000,
    });
    if (kind === 'dialogue') {
      assertExactKeys(
        beat,
        ['kind', 'phase', 'speakerId', 'addressedCharacterIds', 'delivery', 'text'],
        beatContext,
      );
      return {
        kind,
        phase,
        speakerId: stableId.character(beat.speakerId),
        addressedCharacterIds: readArray(
          beat.addressedCharacterIds,
          `${beatContext}.addressedCharacterIds`,
          { maxLength: 20 },
        ).map((characterId) =>
          characterId === 'player' ? 'player' : stableId.character(characterId),
        ),
        ...(beat.delivery === undefined
          ? {}
          : {
              delivery: readString(beat.delivery, `${beatContext}.delivery`, {
                minLength: 1,
                maxLength: 80,
              }),
            }),
        text,
      };
    }
    if (kind === 'ambient_voice') {
      assertExactKeys(beat, ['kind', 'phase', 'sourceLabel', 'text'], beatContext);
      return {
        kind,
        phase,
        sourceLabel: readString(beat.sourceLabel, `${beatContext}.sourceLabel`, {
          minLength: 1,
          maxLength: 80,
        }),
        text,
      };
    }
    assertExactKeys(beat, ['kind', 'phase', 'text'], beatContext);
    return { kind, phase, text };
  });
}

function parseVisibleEvents(value: unknown): readonly AiWorldVisibleEvent[] {
  const context = 'AiWorldEvolutionRequest.visibleEvents';
  return readArray(value, context, { maxLength: 30 }).map((item, index) => {
    const eventContext = `${context}[${index}]`;
    const event = readObject(item, eventContext);
    assertExactKeys(event, ['eventId', 'actorId', 'beats'], eventContext);
    return {
      eventId: id(event.eventId, `${eventContext}.eventId`),
      actorId: readString(event.actorId, `${eventContext}.actorId`, {
        minLength: 1,
        maxLength: 80,
      }),
      beats: parseVisibleBeats(event.beats, `${eventContext}.beats`),
    };
  });
}

function assertActorIsPresent(
  actor: AiWorldActorContext,
  presentCharacters: readonly AiWorldPresentCharacter[],
): void {
  const context = 'AiWorldEvolutionRequest.presentCharacters';
  const presentActor = presentCharacters.find((item) => item.characterId === actor.characterId);
  if (presentActor === undefined) throw new TypeError(`${context} must include the actor`);
  if (
    presentActor.displayName !== actor.displayName ||
    presentActor.publicRole !== actor.publicRole
  ) {
    throw new TypeError(`${context} actor identity does not match actor profile`);
  }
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
  const visibleEvents = parseVisibleEvents(object.visibleEvents);
  const actor = parseAiWorldActor(object.actor);
  const presentCharacters = parseAiWorldPresentCharacters(object.presentCharacters);
  const encounterableCharacters =
    object.encounterableCharacters === undefined
      ? []
      : parseAiWorldPresentCharacters(object.encounterableCharacters, {
          context: `${context}.encounterableCharacters`,
          minLength: 0,
        });
  assertActorIsPresent(actor, presentCharacters);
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
    interaction: parseInteraction(object.interaction),
    followup: parseAiWorldFollowupContext(object.followup),
    actor,
    presentCharacters,
    encounterableCharacters,
    visibleEvents,
    replyToEvent:
      object.replyToEvent === undefined || object.replyToEvent === null
        ? null
        : parseVisibleEvents([object.replyToEvent])[0]!,
    responseExpectation: readEnum(
      object.responseExpectation,
      AI_WORLD_RESPONSE_EXPECTATIONS,
      `${context}.responseExpectation`,
    ),
    currentAttractor: parseAiWorldCurrentAttractorContext(object.currentAttractor),
    mayAdvanceAttractor: readBoolean(object.mayAdvanceAttractor, `${context}.mayAdvanceAttractor`),
    allowedActions,
    allowedEffects: strings(object.allowedEffects, `${context}.allowedEffects`, 30, 100),
    continuityCreationIds: parseContinuityCreationIds(object.continuityCreationIds),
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
