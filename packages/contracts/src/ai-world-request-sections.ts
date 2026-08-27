import { parseAiWorldActor, parseAiWorldPresentCharacters } from './ai-world-actor-parser';
import type {
  AiWorldActorContext,
  AiWorldContinuityCreationIds,
  AiWorldInteractionContext,
  AiWorldPresentCharacter,
  AiWorldSupportingActorContext,
  AiWorldVisibleBeat,
  AiWorldVisibleEvent,
} from './ai-world';
import { parseStableId, stableId } from './ids';
import {
  WORLD_ARBITRATION_REASONS,
  WORLD_EVENT_KINDS,
  WORLD_INTERACTION_OBLIGATION_KINDS,
} from './world';
import { assertExactKeys, readArray, readEnum, readObject, readString } from './validation';

export const AI_WORLD_BEAT_PHASES = ['current_scene', 'action_result'] as const;
export const AI_WORLD_VISIBLE_BEAT_KINDS = [
  'player_input',
  'dialogue',
  'stage_direction',
  'ambient_voice',
  'system',
] as const;
export const AI_WORLD_INTERACTION_ROLES = [
  'primary',
  'interjector',
  'followup',
  'scene_lead',
] as const;
export const AI_WORLD_MAX_SUPPORTING_ACTORS = 8;

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function strings(value: unknown, context: string, maxLength: number, itemMax: number) {
  return readArray(value, context, { maxLength }).map((item, index) =>
    readString(item, `${context}[${index}]`, { minLength: 1, maxLength: itemMax }),
  );
}

export function parseAiWorldInteraction(value: unknown): AiWorldInteractionContext | null {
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

export function parseAiWorldContinuityCreationIds(
  value: unknown,
  context = 'AiWorldEvolutionRequest.continuityCreationIds',
): AiWorldContinuityCreationIds {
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

function parseSupportingActors(value: unknown): readonly AiWorldSupportingActorContext[] {
  const context = 'AiWorldEvolutionRequest.supportingActors';
  if (value === undefined || value === null) return [];
  const actors = readArray(value, context, {
    maxLength: AI_WORLD_MAX_SUPPORTING_ACTORS,
  }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const object = readObject(item, itemContext);
    assertExactKeys(
      object,
      ['actor', 'interaction', 'allowedEffects', 'continuityCreationIds'],
      itemContext,
    );
    return {
      actor: parseAiWorldActor(object.actor, `${itemContext}.actor`),
      interaction: parseAiWorldInteraction(object.interaction),
      allowedEffects: strings(object.allowedEffects, `${itemContext}.allowedEffects`, 30, 100),
      continuityCreationIds: parseAiWorldContinuityCreationIds(
        object.continuityCreationIds,
        `${itemContext}.continuityCreationIds`,
      ),
    };
  });
  if (new Set(actors.map((item) => item.actor.characterId)).size !== actors.length) {
    throw new TypeError(`${context} contains duplicate characters`);
  }
  return actors;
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

function assertSupportingActorIsAvailable(
  actor: AiWorldActorContext,
  presentCharacters: readonly AiWorldPresentCharacter[],
  encounterableCharacters: readonly AiWorldPresentCharacter[],
): void {
  const context = 'AiWorldEvolutionRequest.supportingActors';
  const available = [...presentCharacters, ...encounterableCharacters].find(
    (item) => item.characterId === actor.characterId,
  );
  if (available === undefined) {
    throw new TypeError(`${context} actor must be present or encounterable`);
  }
  if (available.displayName !== actor.displayName || available.publicRole !== actor.publicRole) {
    throw new TypeError(`${context} actor identity does not match its public profile`);
  }
}

export function parseAiWorldRequestParticipants(object: Record<string, unknown>) {
  const context = 'AiWorldEvolutionRequest';
  const actor = parseAiWorldActor(object.actor);
  const supportingActors = parseSupportingActors(object.supportingActors);
  const presentCharacters = parseAiWorldPresentCharacters(object.presentCharacters);
  const encounterableCharacters =
    object.encounterableCharacters === undefined
      ? []
      : parseAiWorldPresentCharacters(object.encounterableCharacters, {
          context: `${context}.encounterableCharacters`,
          minLength: 0,
        });
  assertActorIsPresent(actor, presentCharacters);
  supportingActors.forEach((supporting) =>
    assertSupportingActorIsAvailable(supporting.actor, presentCharacters, encounterableCharacters),
  );
  if (supportingActors.some((supporting) => supporting.actor.characterId === actor.characterId)) {
    throw new TypeError(`${context}.supportingActors cannot repeat the primary actor`);
  }
  const approvedSpeakerIds = new Set([
    actor.characterId,
    ...supportingActors.map((supporting) => supporting.actor.characterId),
  ]);
  const requiredSceneSpeakerIds =
    object.requiredSceneSpeakerIds === undefined || object.requiredSceneSpeakerIds === null
      ? []
      : readArray(object.requiredSceneSpeakerIds, `${context}.requiredSceneSpeakerIds`, {
          maxLength: 3,
        }).map(stableId.character);
  if (new Set(requiredSceneSpeakerIds).size !== requiredSceneSpeakerIds.length) {
    throw new TypeError(`${context}.requiredSceneSpeakerIds contains duplicates`);
  }
  if (requiredSceneSpeakerIds.some((characterId) => !approvedSpeakerIds.has(characterId))) {
    throw new TypeError(`${context}.requiredSceneSpeakerIds contains an unapproved speaker`);
  }
  if (requiredSceneSpeakerIds.length > 0 && !requiredSceneSpeakerIds.includes(actor.characterId)) {
    throw new TypeError(`${context}.requiredSceneSpeakerIds must include the primary actor`);
  }
  return {
    actor,
    supportingActors,
    requiredSceneSpeakerIds,
    presentCharacters,
    encounterableCharacters,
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
    if (kind === 'stage_direction') {
      assertExactKeys(beat, ['kind', 'phase', 'depictedCharacterIds', 'text'], beatContext);
      return {
        kind,
        phase,
        depictedCharacterIds: readArray(
          beat.depictedCharacterIds ?? [],
          `${beatContext}.depictedCharacterIds`,
          { maxLength: 20 },
        ).map((characterId) =>
          characterId === 'player' ? 'player' : stableId.character(characterId),
        ),
        text,
      };
    }
    assertExactKeys(beat, ['kind', 'phase', 'text'], beatContext);
    return { kind, phase, text };
  });
}

export function parseAiWorldVisibleEvents(value: unknown): readonly AiWorldVisibleEvent[] {
  const context = 'AiWorldEvolutionRequest.visibleEvents';
  return readArray(value, context, { maxLength: 30 }).map((item, index) => {
    const eventContext = `${context}[${index}]`;
    const event = readObject(item, eventContext);
    assertExactKeys(event, ['eventId', 'actorId', 'kind', 'beats'], eventContext);
    return {
      eventId: id(event.eventId, `${eventContext}.eventId`),
      actorId: readString(event.actorId, `${eventContext}.actorId`, {
        minLength: 1,
        maxLength: 80,
      }),
      kind: readEnum(event.kind, WORLD_EVENT_KINDS, `${eventContext}.kind`),
      beats: parseVisibleBeats(event.beats, `${eventContext}.beats`),
    };
  });
}
