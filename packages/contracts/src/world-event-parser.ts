import { stableId, parseStableId } from './ids';
import {
  WORLD_EVENT_BEAT_KINDS,
  WORLD_EVENT_BEAT_PHASES,
  WORLD_EVENT_KINDS,
  WORLD_EVENT_TURN_ROLES,
  WORLD_EVENT_VISIBILITIES,
  type WorldEvent,
} from './world';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function stringIds(value: unknown, context: string, maxLength = 200): readonly string[] {
  const values = readArray(value, context, { maxLength }).map((item) => id(item, context));
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
  return values;
}

function nullableEventId(value: unknown, context: string) {
  return value === null ? null : stableId.domainEvent(readString(value, context));
}

function parseSceneContext(value: unknown, context: string) {
  const scene = readObject(value, context);
  assertExactKeys(scene, ['actId', 'sceneId', 'locationId'], context);
  return {
    actId: stableId.act(scene.actId),
    sceneId: stableId.scene(scene.sceneId),
    locationId: id(scene.locationId, `${context}.locationId`),
  };
}

function parseBeat(value: unknown, beatContext: string): WorldEvent['beats'][number] {
  const beat = readObject(value, beatContext);
  const kind = readEnum(beat.kind, WORLD_EVENT_BEAT_KINDS, `${beatContext}.kind`);
  const phase = readEnum(beat.phase, WORLD_EVENT_BEAT_PHASES, `${beatContext}.phase`);
  const text = readString(beat.text, `${beatContext}.text`, { minLength: 1, maxLength: 2_000 });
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
      addressedCharacterIds: stringIds(
        beat.addressedCharacterIds,
        `${beatContext}.addressedCharacterIds`,
        20,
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
      depictedCharacterIds: (beat.depictedCharacterIds === undefined
        ? []
        : stringIds(beat.depictedCharacterIds, `${beatContext}.depictedCharacterIds`, 20)
      ).map((characterId) =>
        characterId === 'player' ? 'player' : stableId.character(characterId),
      ),
      text,
    };
  }
  assertExactKeys(beat, ['kind', 'phase', 'text'], beatContext);
  return { kind, phase, text };
}

function validateEvent(event: WorldEvent, context: string): void {
  const dialogues = event.beats.filter((beat) => beat.kind === 'dialogue');
  if (
    (event.kind === 'player_utterance' || event.kind === 'player_action') &&
    !event.beats.every((beat) => beat.kind === 'player_input')
  ) {
    throw new TypeError(`${context} player event contains a non-player beat`);
  }
  if (event.kind === 'npc_utterance' && dialogues.length < 1) {
    throw new TypeError(`${context} NPC utterance event requires dialogue`);
  }
  if (event.kind === 'npc_action' && dialogues.length !== 0) {
    throw new TypeError(`${context} NPC action event cannot contain a dialogue beat`);
  }
  if (dialogues.length > 0) {
    if (event.actorId === 'player' || event.actorId === 'environment') {
      throw new TypeError(`${context} dialogue requires an NPC scene owner`);
    }
    const dialogueAudience = [
      ...new Set(dialogues.flatMap((dialogue) => dialogue.addressedCharacterIds)),
    ];
    if (
      dialogueAudience.length !== event.audienceCharacterIds.length ||
      dialogueAudience.some(
        (characterId, index) => event.audienceCharacterIds[index] !== characterId,
      )
    ) {
      throw new TypeError(`${context} dialogue audience does not match its event audience`);
    }
  } else if (event.actorId !== 'player' && event.audienceCharacterIds.length > 0) {
    throw new TypeError(`${context} cannot have an NPC audience without dialogue`);
  }
  let reachedActionResult = false;
  for (const beat of event.beats) {
    if (beat.phase === 'action_result') reachedActionResult = true;
    else if (reachedActionResult)
      throw new TypeError(`${context} returns to its prior scene phase`);
  }
  if (event.destinationLocationId !== null && !reachedActionResult) {
    throw new TypeError(`${context} destination requires an action-result beat`);
  }
  if (event.visibility === 'reader_interlude' && event.audienceCharacterIds.includes('player')) {
    throw new TypeError(`${context} reader interlude cannot address the player character`);
  }
}

// Event shape and cross-field segment invariants belong to the same strict boundary.
export function parseWorldEvent(value: unknown, index: number): WorldEvent {
  const context = `WorldState.eventLog[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'eventId',
      'revision',
      'occurredAtMs',
      'kind',
      'visibility',
      'actorId',
      'audienceCharacterIds',
      'actionTag',
      'beats',
      'sceneContext',
      'destinationLocationId',
      'establishedCharacterIds',
      'interactionId',
      'rootEventId',
      'turnRole',
    ],
    context,
  );
  const actorRaw = readString(object.actorId, `${context}.actorId`, {
    minLength: 1,
    maxLength: 80,
  });
  const sceneContext =
    object.sceneContext === undefined
      ? undefined
      : parseSceneContext(object.sceneContext, `${context}.sceneContext`);
  const event: WorldEvent = {
    eventId: stableId.domainEvent(object.eventId),
    revision: readInteger(object.revision, `${context}.revision`, { min: 1 }),
    occurredAtMs: readInteger(object.occurredAtMs, `${context}.occurredAtMs`, { min: 0 }),
    kind: readEnum(object.kind, WORLD_EVENT_KINDS, `${context}.kind`),
    visibility: readEnum(object.visibility, WORLD_EVENT_VISIBILITIES, `${context}.visibility`),
    actorId:
      actorRaw === 'player' || actorRaw === 'environment' ? actorRaw : stableId.character(actorRaw),
    audienceCharacterIds: stringIds(
      object.audienceCharacterIds,
      `${context}.audienceCharacterIds`,
      100,
    ).map((characterId) => (characterId === 'player' ? 'player' : stableId.character(characterId))),
    actionTag: id(object.actionTag, `${context}.actionTag`),
    beats: readArray(object.beats, `${context}.beats`, { minLength: 1, maxLength: 24 }).map(
      (beat, beatIndex) => parseBeat(beat, `${context}.beats[${beatIndex}]`),
    ),
    ...(sceneContext === undefined ? {} : { sceneContext }),
    destinationLocationId:
      object.destinationLocationId === undefined || object.destinationLocationId === null
        ? null
        : id(object.destinationLocationId, `${context}.destinationLocationId`),
    establishedCharacterIds:
      object.establishedCharacterIds === undefined
        ? []
        : stringIds(object.establishedCharacterIds, `${context}.establishedCharacterIds`, 20).map(
            stableId.character,
          ),
    interactionId:
      object.interactionId === null ? null : id(object.interactionId, `${context}.interactionId`),
    rootEventId: nullableEventId(object.rootEventId, `${context}.rootEventId`),
    turnRole: readEnum(object.turnRole, WORLD_EVENT_TURN_ROLES, `${context}.turnRole`),
  };
  validateEvent(event, context);
  return event;
}
