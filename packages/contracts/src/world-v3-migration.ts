import type { WorldState } from './world';
import { migrateWorldStateV5 } from './world-v5-migration';
import { assertExactKeys, readArray, readInteger, readObject, readString } from './validation';

const V3_WORLD_KEYS = [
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
] as const;

const V3_CHARACTER_KEYS = [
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
] as const;

const V3_EVENT_KEYS = [
  'eventId',
  'revision',
  'occurredAtMs',
  'kind',
  'actorId',
  'audienceCharacterIds',
  'actionTag',
  'publicText',
  'observableAction',
] as const;

function migrateCharacter(value: unknown, index: number) {
  const context = `WorldStateV3.characterStates[${index}]`;
  const character = readObject(value, context);
  assertExactKeys(character, V3_CHARACTER_KEYS, context);
  const characterId = readString(character.characterId, `${context}.characterId`, {
    minLength: 1,
    maxLength: 80,
  });
  const goals = readArray(character.goals, `${context}.goals`, { maxLength: 20 });
  const trust = readInteger(character.trustToPlayer, `${context}.trustToPlayer`, {
    min: 0,
    max: 100,
  });
  const migrated = {
    ...character,
    knowledge: [],
    intentions: goals.map((goal, goalIndex) => ({
      intentionId: `intention.migrated.${characterId}.${goalIndex + 1}`,
      summary: readString(goal, `${context}.goals[${goalIndex}]`, {
        minLength: 1,
        maxLength: 200,
      }),
      urgency: 'normal',
      status: 'active',
      sourceEventId: null,
    })),
    commitments: [],
    unresolvedMatters: [],
    relationshipToPlayer: {
      attitude: trust >= 55 ? 'receptive' : trust <= 25 ? 'wary' : 'neutral',
      sourceEventId: null,
    },
  };
  Reflect.deleteProperty(migrated, 'goals');
  return migrated;
}

function migrateEvent(value: unknown, index: number) {
  const context = `WorldStateV3.eventLog[${index}]`;
  const event = readObject(value, context);
  assertExactKeys(event, V3_EVENT_KEYS, context);
  const primaryKind =
    event.actorId === 'player'
      ? 'player_input'
      : event.kind === 'npc_utterance'
        ? 'actor_utterance'
        : event.kind === 'history_anchor' || event.kind === 'history_bridge'
          ? 'system'
          : 'scene_narration';
  const migrated = {
    ...event,
    segments: [
      { kind: primaryKind, text: event.publicText },
      ...(event.observableAction === null
        ? []
        : [{ kind: 'observable_action', text: event.observableAction }]),
    ],
    destinationLocationId: null,
    interactionId: null,
    rootEventId: null,
    turnRole: event.actorId === 'player' ? 'player_input' : 'autonomous',
  };
  Reflect.deleteProperty(migrated, 'publicText');
  Reflect.deleteProperty(migrated, 'observableAction');
  return migrated;
}

/** Strictly upgrades only the immediately preceding schema. It never invents past continuity. */
export function migrateWorldStateV3(value: unknown): WorldState {
  const object = readObject(value, 'WorldStateV3');
  assertExactKeys(object, V3_WORLD_KEYS, 'WorldStateV3');
  const version = readInteger(object.schemaVersion, 'WorldStateV3.schemaVersion');
  if (version !== 3) throw new RangeError(`Unsupported WorldState migration version: ${version}`);
  const migratedCharacters = readArray(object.characterStates, 'WorldStateV3.characterStates', {
    minLength: 1,
    maxLength: 100,
  }).map(migrateCharacter);
  const migratedEvents = readArray(object.eventLog, 'WorldStateV3.eventLog', {
    maxLength: 10_000,
  }).map(migrateEvent);
  return migrateWorldStateV5({
    ...object,
    schemaVersion: 5,
    characterStates: migratedCharacters,
    eventLog: migratedEvents,
    activeInteraction: null,
    interactionObligations: [],
  });
}
