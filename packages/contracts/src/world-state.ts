import { stableId, parseStableId } from './ids';
import { parseJsonValue } from './json';
import { parseWorldCharacterState } from './world-character-state';
import {
  HISTORY_ATTRACTOR_STATUSES,
  WORLD_ARBITRATION_REASONS,
  WORLD_EVENT_KINDS,
  WORLD_EVENT_VISIBILITIES,
  WORLD_EVENT_BEAT_KINDS,
  WORLD_EVENT_BEAT_PHASES,
  WORLD_EVENT_TURN_ROLES,
  WORLD_INTERACTION_STAGES,
  WORLD_INTERACTION_TURN_ROLES,
  WORLD_PAUSE_REASONS,
  WORLD_STATE_SCHEMA_VERSION,
  type HistoryAttractorProgress,
  type WorldEvent,
  type WorldLocationState,
  type WorldState,
} from './world';
import { parseWorldCampaignState, validateWorldCampaignReferences } from './world-campaign';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';
import {
  parseWorldInteractionObligations,
  validateWorldInteractionReferences,
} from './world-interaction-obligation-parser';

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function nullableEventId(value: unknown, context: string) {
  return value === null ? null : stableId.domainEvent(readString(value, context));
}

function stringIds(value: unknown, context: string, maxLength = 200): readonly string[] {
  const values = readArray(value, context, { maxLength }).map((item) => id(item, context));
  unique(values, context);
  return values;
}

function parseLocation(value: unknown, index: number): WorldLocationState {
  const context = `WorldState.locations[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['locationId', 'label', 'description', 'tags'], context);
  return {
    locationId: id(object.locationId, `${context}.locationId`),
    label: readString(object.label, `${context}.label`, { minLength: 1, maxLength: 80 }),
    description: readString(object.description, `${context}.description`, {
      minLength: 1,
      maxLength: 400,
    }),
    tags: readArray(object.tags, `${context}.tags`, { maxLength: 20 }).map((tag, tagIndex) =>
      readString(tag, `${context}.tags[${tagIndex}]`, { minLength: 1, maxLength: 80 }),
    ),
  };
}

function parseAttractor(value: unknown, index: number): HistoryAttractorProgress {
  const context = `WorldState.attractors[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['attractorId', 'status', 'pressure', 'satisfiedByEventId'], context);
  return {
    attractorId: id(object.attractorId, `${context}.attractorId`),
    status: readEnum(object.status, HISTORY_ATTRACTOR_STATUSES, `${context}.status`),
    pressure: readInteger(object.pressure, `${context}.pressure`, { min: 0, max: 100 }),
    satisfiedByEventId:
      object.satisfiedByEventId === null ? null : stableId.domainEvent(object.satisfiedByEventId),
  };
}

// Event shape and cross-field segment invariants belong to the same strict boundary.
// eslint-disable-next-line max-lines-per-function
function parseEvent(value: unknown, index: number): WorldEvent {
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
    beats: readArray(object.beats, `${context}.beats`, {
      minLength: 1,
      maxLength: 8,
    }).map((value, beatIndex) => {
      const beatContext = `${context}.beats[${beatIndex}]`;
      const beat = readObject(value, beatContext);
      const kind = readEnum(beat.kind, WORLD_EVENT_BEAT_KINDS, `${beatContext}.kind`);
      const phase = readEnum(beat.phase, WORLD_EVENT_BEAT_PHASES, `${beatContext}.phase`);
      const text = readString(beat.text, `${beatContext}.text`, { minLength: 1, maxLength: 360 });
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
                  maxLength: 16,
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
    }),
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
  const dialogues = event.beats.filter((beat) => beat.kind === 'dialogue');
  if (dialogues.length > 1) throw new TypeError(`${context} has more than one dialogue beat`);
  if (
    (event.kind === 'player_utterance' || event.kind === 'player_action') &&
    !event.beats.every((beat) => beat.kind === 'player_input')
  ) {
    throw new TypeError(`${context} player event contains a non-player beat`);
  }
  if (event.kind === 'npc_utterance' && dialogues.length !== 1) {
    throw new TypeError(`${context} NPC utterance event requires one dialogue beat`);
  }
  if (event.kind === 'npc_action' && dialogues.length !== 0) {
    throw new TypeError(`${context} NPC action event cannot contain a dialogue beat`);
  }
  const dialogue = dialogues[0];
  if (dialogue !== undefined) {
    if (dialogue.speakerId !== event.actorId) {
      throw new TypeError(`${context} dialogue speaker does not match its actor`);
    }
    if (
      dialogue.addressedCharacterIds.length !== event.audienceCharacterIds.length ||
      dialogue.addressedCharacterIds.some(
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
  return event;
}

function parseFacts(value: unknown): Readonly<Record<string, ReturnType<typeof parseJsonValue>>> {
  const object = readObject(value, 'WorldState.facts');
  if (Object.keys(object).length > 1_000) throw new RangeError('WorldState.facts is too large');
  return Object.fromEntries(
    Object.entries(object).map(([key, fact]) => [
      id(key, 'WorldState.facts key'),
      parseJsonValue(fact),
    ]),
  );
}

function parseWorldCollections(object: Record<string, unknown>) {
  const locations = readArray(object.locations, 'WorldState.locations', {
    minLength: 1,
    maxLength: 100,
  }).map(parseLocation);
  const characters = readArray(object.characterStates, 'WorldState.characterStates', {
    minLength: 1,
    maxLength: 100,
  }).map(parseWorldCharacterState);
  const attractors = readArray(object.attractors, 'WorldState.attractors', {
    maxLength: 100,
  }).map(parseAttractor);
  const eventLog = readArray(object.eventLog, 'WorldState.eventLog', { maxLength: 10_000 }).map(
    parseEvent,
  );
  unique(
    locations.map((item) => item.locationId),
    'WorldState.locations',
  );
  unique(
    characters.map((item) => item.characterId),
    'WorldState.characterStates',
  );
  unique(
    attractors.map((item) => item.attractorId),
    'WorldState.attractors',
  );
  unique(
    eventLog.map((item) => item.eventId),
    'WorldState.eventLog',
  );
  return { locations, characters, attractors, eventLog };
}

function validateWorldReferences(
  collections: ReturnType<typeof parseWorldCollections>,
  revision: number,
  factIds: ReadonlySet<string>,
): Set<string> {
  const eventIds = new Set(collections.eventLog.map((item) => item.eventId));
  const readerInterludeEventIds = new Set(
    collections.eventLog
      .filter((event) => event.visibility === 'reader_interlude')
      .map((event) => event.eventId),
  );
  const locationIds = new Set(collections.locations.map((item) => item.locationId));
  for (const character of collections.characters) {
    if (!locationIds.has(character.locationId))
      throw new TypeError('Character location is unknown');
    if (character.knowledge.some((knowledge) => !factIds.has(knowledge.factId))) {
      throw new TypeError('WorldState character knowledge references an unknown fact');
    }
    if (
      character.knowledge.some(
        (knowledge) =>
          knowledge.sourceEventId !== null && readerInterludeEventIds.has(knowledge.sourceEventId),
      )
    ) {
      throw new TypeError(
        'WorldState character knowledge cannot originate from a reader interlude',
      );
    }
    const references = [
      ...character.memoryEventIds,
      ...character.trustEvidence.map((item) => item.sourceEventId),
      ...character.knowledge.flatMap((item) =>
        item.sourceEventId === null ? [] : [item.sourceEventId],
      ),
      ...character.intentions.flatMap((item) =>
        item.sourceEventId === null ? [] : [item.sourceEventId],
      ),
      ...character.commitments.flatMap((item) => [
        item.sourceEventId,
        ...(item.resolutionEventId === null ? [] : [item.resolutionEventId]),
      ]),
      ...character.unresolvedMatters.flatMap((item) => [
        item.sourceEventId,
        ...(item.resolutionEventId === null ? [] : [item.resolutionEventId]),
      ]),
      ...(character.relationshipToPlayer.sourceEventId === null
        ? []
        : [character.relationshipToPlayer.sourceEventId]),
      ...character.beliefs.flatMap((belief) => [
        ...belief.evidenceEventIds,
        ...belief.contradictionEventIds,
      ]),
    ];
    if (references.some((eventId) => !eventIds.has(eventId))) {
      throw new TypeError('WorldState has dangling event evidence');
    }
  }
  if (collections.eventLog.some((event) => event.revision > revision)) {
    throw new TypeError('WorldState event revision is in the future');
  }
  return locationIds;
}

function parseActiveInteraction(value: unknown) {
  if (value === null) return null;
  const context = 'WorldState.activeInteraction';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'interactionId',
      'triggerEventId',
      'stage',
      'plannedTurns',
      'completedActorIds',
      'sceneActionCommitted',
      'playerActionRequested',
    ],
    context,
  );
  const plannedTurns = readArray(object.plannedTurns, `${context}.plannedTurns`, {
    maxLength: 2,
  }).map((item, index) => {
    const turnContext = `${context}.plannedTurns[${index}]`;
    const turn = readObject(item, turnContext);
    assertExactKeys(turn, ['actorId', 'role', 'reason'], turnContext);
    return {
      actorId: stableId.character(turn.actorId),
      role: readEnum(turn.role, WORLD_INTERACTION_TURN_ROLES, `${turnContext}.role`),
      reason: readEnum(turn.reason, WORLD_ARBITRATION_REASONS, `${turnContext}.reason`),
    };
  });
  unique(
    plannedTurns.map((turn) => turn.actorId),
    `${context}.plannedTurns actorId`,
  );
  if (plannedTurns.filter((turn) => turn.role === 'primary').length > 1) {
    throw new TypeError(`${context} contains more than one primary turn`);
  }
  if (plannedTurns.filter((turn) => turn.role === 'interjector').length > 1) {
    throw new TypeError(`${context} contains more than one interjector turn`);
  }
  const completedActorIds = stringIds(
    object.completedActorIds,
    `${context}.completedActorIds`,
    2,
  ).map(stableId.character);
  if (completedActorIds.some((actorId) => !plannedTurns.some((turn) => turn.actorId === actorId))) {
    throw new TypeError(`${context} completed actor was not planned`);
  }
  return {
    interactionId: id(object.interactionId, `${context}.interactionId`),
    triggerEventId: stableId.domainEvent(object.triggerEventId),
    stage: readEnum(object.stage, WORLD_INTERACTION_STAGES, `${context}.stage`),
    plannedTurns,
    completedActorIds,
    sceneActionCommitted: readBoolean(
      object.sceneActionCommitted,
      `${context}.sceneActionCommitted`,
    ),
    playerActionRequested:
      object.playerActionRequested === undefined
        ? false
        : readBoolean(object.playerActionRequested, `${context}.playerActionRequested`),
  };
}

function parsePause(object: Record<string, unknown>) {
  const paused = readBoolean(object.paused, 'WorldState.paused');
  const pauseReason =
    object.pauseReason === null
      ? null
      : readEnum(object.pauseReason, WORLD_PAUSE_REASONS, 'WorldState.pauseReason');
  if (paused !== (pauseReason !== null)) {
    throw new TypeError('WorldState pause reason must match paused state');
  }
  return { paused, pauseReason };
}

function parsePlayerState(
  player: Record<string, unknown>,
  locationIds: ReadonlySet<string>,
): WorldState['playerState'] {
  const locationId = id(player.locationId, 'WorldState.playerState.locationId');
  if (!locationIds.has(locationId)) throw new TypeError('Player location is unknown');
  return {
    roleId: stableId.role(player.roleId),
    locationId,
    dutyIds: stringIds(player.dutyIds, 'WorldState.playerState.dutyIds', 100).map(stableId.duty),
  };
}

export function parseWorldState(value: unknown): WorldState {
  const object = readObject(value, 'WorldState');
  assertExactKeys(
    object,
    [
      'schemaVersion',
      'contentVersion',
      'chapterId',
      'actId',
      'sceneId',
      'revision',
      'simulationTimeMs',
      'paused',
      'pauseReason',
      'playerState',
      'locations',
      'characterStates',
      'facts',
      'attractors',
      'eventLog',
      'processedCommandIds',
      'activeInteraction',
      'interactionObligations',
      'campaign',
    ],
    'WorldState',
  );
  const version = readInteger(object.schemaVersion, 'WorldState.schemaVersion');
  if (version !== WORLD_STATE_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported WorldState schema version: ${version}`);
  }
  const player = readObject(object.playerState, 'WorldState.playerState');
  assertExactKeys(player, ['roleId', 'locationId', 'dutyIds'], 'WorldState.playerState');
  const collections = parseWorldCollections(object);
  const facts = parseFacts(object.facts);
  const revision = readInteger(object.revision, 'WorldState.revision', { min: 0 });
  const locationIds = validateWorldReferences(collections, revision, new Set(Object.keys(facts)));
  const pause = parsePause(object);
  const activeInteraction = parseActiveInteraction(object.activeInteraction);
  const interactionObligations = parseWorldInteractionObligations(object.interactionObligations);
  const campaign = parseWorldCampaignState(object.campaign);
  validateWorldCampaignReferences(campaign, collections.eventLog, new Set(Object.keys(facts)));
  const characterIds = new Set(collections.characters.map((character) => character.characterId));
  validateWorldInteractionReferences(
    collections.eventLog,
    activeInteraction,
    interactionObligations,
    characterIds,
  );
  return {
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    contentVersion: readString(object.contentVersion, 'WorldState.contentVersion', {
      minLength: 1,
      maxLength: 80,
    }),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    revision,
    simulationTimeMs: readInteger(object.simulationTimeMs, 'WorldState.simulationTimeMs', {
      min: 0,
    }),
    ...pause,
    playerState: parsePlayerState(player, locationIds),
    locations: collections.locations,
    characterStates: collections.characters,
    facts,
    attractors: collections.attractors,
    eventLog: collections.eventLog,
    processedCommandIds: stringIds(
      object.processedCommandIds,
      'WorldState.processedCommandIds',
      10_000,
    ),
    activeInteraction,
    interactionObligations,
    campaign,
  };
}
