import { stableId, parseStableId } from './ids';
import { parseJsonValue } from './json';
import {
  HISTORY_ATTRACTOR_STATUSES,
  WORLD_CHARACTER_MEMORY_DEPTHS,
  WORLD_EVENT_KINDS,
  WORLD_PAUSE_REASONS,
  WORLD_STATE_SCHEMA_VERSION,
  WORLD_TRUST_EVIDENCE_KINDS,
  type HistoryAttractorProgress,
  type WorldBeliefState,
  type WorldCharacterState,
  type WorldEvent,
  type WorldLocationState,
  type WorldState,
  type WorldTrustEvidence,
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

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function stringIds(value: unknown, context: string, maxLength = 200): readonly string[] {
  const values = readArray(value, context, { maxLength }).map((item) => id(item, context));
  unique(values, context);
  return values;
}

function parseBelief(value: unknown, context: string): WorldBeliefState {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'beliefId',
      'proposition',
      'confidence',
      'evidenceEventIds',
      'contradictionEventIds',
      'updatedRevision',
    ],
    context,
  );
  return {
    beliefId: id(object.beliefId, `${context}.beliefId`),
    proposition: readString(object.proposition, `${context}.proposition`, {
      minLength: 1,
      maxLength: 400,
    }),
    confidence: readInteger(object.confidence, `${context}.confidence`, { min: 0, max: 100 }),
    evidenceEventIds: stringIds(object.evidenceEventIds, `${context}.evidenceEventIds`).map(
      stableId.domainEvent,
    ),
    contradictionEventIds: stringIds(
      object.contradictionEventIds,
      `${context}.contradictionEventIds`,
    ).map(stableId.domainEvent),
    updatedRevision: readInteger(object.updatedRevision, `${context}.updatedRevision`, { min: 0 }),
  };
}

function parseTrustEvidence(value: unknown, context: string): WorldTrustEvidence {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['evidenceId', 'kind', 'sourceEventId', 'summary', 'delta', 'resultingTrust'],
    context,
  );
  return {
    evidenceId: id(object.evidenceId, `${context}.evidenceId`),
    kind: readEnum(object.kind, WORLD_TRUST_EVIDENCE_KINDS, `${context}.kind`),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    delta: readInteger(object.delta, `${context}.delta`, { min: -10, max: 10 }),
    resultingTrust: readInteger(object.resultingTrust, `${context}.resultingTrust`, {
      min: 0,
      max: 100,
    }),
  };
}

function parseCharacter(value: unknown, index: number): WorldCharacterState {
  const context = `WorldState.characterStates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'characterId',
      'locationId',
      'present',
      'memoryDepth',
      'trustToPlayer',
      'trustEvidence',
      'beliefs',
      'goals',
      'emotionalState',
      'memoryEventIds',
      'nextDecisionAtMs',
    ],
    context,
  );
  const trustEvidence = readArray(object.trustEvidence, `${context}.trustEvidence`, {
    maxLength: 500,
  }).map((item, evidenceIndex) =>
    parseTrustEvidence(item, `${context}.trustEvidence[${evidenceIndex}]`),
  );
  const beliefs = readArray(object.beliefs, `${context}.beliefs`, { maxLength: 200 }).map(
    (item, beliefIndex) => parseBelief(item, `${context}.beliefs[${beliefIndex}]`),
  );
  unique(
    trustEvidence.map((item) => item.evidenceId),
    `${context}.trustEvidence`,
  );
  unique(
    beliefs.map((item) => item.beliefId),
    `${context}.beliefs`,
  );
  return {
    characterId: stableId.character(object.characterId),
    locationId: id(object.locationId, `${context}.locationId`),
    present: readBoolean(object.present, `${context}.present`),
    memoryDepth: readEnum(
      object.memoryDepth,
      WORLD_CHARACTER_MEMORY_DEPTHS,
      `${context}.memoryDepth`,
    ),
    trustToPlayer: readInteger(object.trustToPlayer, `${context}.trustToPlayer`, {
      min: 0,
      max: 100,
    }),
    trustEvidence,
    beliefs,
    goals: readArray(object.goals, `${context}.goals`, { maxLength: 20 }).map((goal, goalIndex) =>
      readString(goal, `${context}.goals[${goalIndex}]`, { minLength: 1, maxLength: 200 }),
    ),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 120,
    }),
    memoryEventIds: stringIds(object.memoryEventIds, `${context}.memoryEventIds`, 2_000).map(
      stableId.domainEvent,
    ),
    nextDecisionAtMs: readInteger(object.nextDecisionAtMs, `${context}.nextDecisionAtMs`, {
      min: 0,
    }),
  };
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
      'actorId',
      'audienceCharacterIds',
      'actionTag',
      'publicText',
      'observableAction',
    ],
    context,
  );
  const actorRaw = readString(object.actorId, `${context}.actorId`, {
    minLength: 1,
    maxLength: 80,
  });
  return {
    eventId: stableId.domainEvent(object.eventId),
    revision: readInteger(object.revision, `${context}.revision`, { min: 1 }),
    occurredAtMs: readInteger(object.occurredAtMs, `${context}.occurredAtMs`, { min: 0 }),
    kind: readEnum(object.kind, WORLD_EVENT_KINDS, `${context}.kind`),
    actorId:
      actorRaw === 'player' || actorRaw === 'environment' ? actorRaw : stableId.character(actorRaw),
    audienceCharacterIds: stringIds(
      object.audienceCharacterIds,
      `${context}.audienceCharacterIds`,
      100,
    ).map(stableId.character),
    actionTag: id(object.actionTag, `${context}.actionTag`),
    publicText: readString(object.publicText, `${context}.publicText`, {
      minLength: 1,
      maxLength: 1_200,
    }),
    observableAction:
      object.observableAction === null
        ? null
        : readString(object.observableAction, `${context}.observableAction`, {
            minLength: 1,
            maxLength: 500,
          }),
  };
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
  }).map(parseCharacter);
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
): Set<string> {
  const eventIds = new Set(collections.eventLog.map((item) => item.eventId));
  const locationIds = new Set(collections.locations.map((item) => item.locationId));
  for (const character of collections.characters) {
    if (!locationIds.has(character.locationId))
      throw new TypeError('Character location is unknown');
    const references = [
      ...character.memoryEventIds,
      ...character.trustEvidence.map((item) => item.sourceEventId),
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
  const revision = readInteger(object.revision, 'WorldState.revision', { min: 0 });
  const locationIds = validateWorldReferences(collections, revision);
  const pause = parsePause(object);
  const playerLocationId = id(player.locationId, 'WorldState.playerState.locationId');
  if (!locationIds.has(playerLocationId)) throw new TypeError('Player location is unknown');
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
    playerState: {
      roleId: stableId.role(player.roleId),
      locationId: playerLocationId,
      dutyIds: stringIds(player.dutyIds, 'WorldState.playerState.dutyIds', 100).map(stableId.duty),
    },
    locations: collections.locations,
    characterStates: collections.characters,
    facts: parseFacts(object.facts),
    attractors: collections.attractors,
    eventLog: collections.eventLog,
    processedCommandIds: stringIds(
      object.processedCommandIds,
      'WorldState.processedCommandIds',
      10_000,
    ),
  };
}
