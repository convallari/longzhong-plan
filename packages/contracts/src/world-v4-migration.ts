import type { WorldState } from './world';
import { migrateWorldStateV5 } from './world-v5-migration';
import { assertExactKeys, readArray, readInteger, readObject } from './validation';

const V4_WORLD_KEYS = [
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
] as const;

const V4_EVENT_KEYS = [
  'eventId',
  'revision',
  'occurredAtMs',
  'kind',
  'actorId',
  'audienceCharacterIds',
  'actionTag',
  'publicText',
  'observableAction',
  'destinationLocationId',
  'establishedCharacterIds',
  'interactionId',
  'rootEventId',
  'turnRole',
] as const;

function migrateEvent(value: unknown, index: number) {
  const context = `WorldStateV4.eventLog[${index}]`;
  const event = readObject(value, context);
  assertExactKeys(event, V4_EVENT_KEYS, context);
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
  };
  Reflect.deleteProperty(migrated, 'publicText');
  Reflect.deleteProperty(migrated, 'observableAction');
  return migrated;
}

export function migrateWorldStateV4(value: unknown): WorldState {
  const object = readObject(value, 'WorldStateV4');
  assertExactKeys(object, V4_WORLD_KEYS, 'WorldStateV4');
  const version = readInteger(object.schemaVersion, 'WorldStateV4.schemaVersion');
  if (version !== 4) throw new RangeError(`Unsupported WorldState migration version: ${version}`);
  return migrateWorldStateV5({
    ...object,
    schemaVersion: 5,
    eventLog: readArray(object.eventLog, 'WorldStateV4.eventLog', { maxLength: 10_000 }).map(
      migrateEvent,
    ),
  });
}
