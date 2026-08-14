import { WORLD_STATE_SCHEMA_VERSION, type WorldState } from './world';
import { parseWorldState } from './world-state';
import { assertExactKeys, readArray, readInteger, readObject } from './validation';
import { initialWorldCampaignState } from './world-campaign';

const V5_WORLD_KEYS = [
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

const V5_EVENT_KEYS = [
  'eventId',
  'revision',
  'occurredAtMs',
  'kind',
  'actorId',
  'audienceCharacterIds',
  'actionTag',
  'segments',
  'destinationLocationId',
  'establishedCharacterIds',
  'interactionId',
  'rootEventId',
  'turnRole',
] as const;

function migrateEvent(value: unknown, index: number) {
  const context = `WorldStateV5.eventLog[${index}]`;
  const event = readObject(value, context);
  assertExactKeys(event, V5_EVENT_KEYS, context);
  const segments = readArray(event.segments, `${context}.segments`, { minLength: 1, maxLength: 8 });
  return {
    ...event,
    visibility: 'character_experience',
    beats: segments.map((value, segmentIndex) => {
      const segmentContext = `${context}.segments[${segmentIndex}]`;
      const segment = readObject(value, segmentContext);
      assertExactKeys(segment, ['kind', 'text'], segmentContext);
      if (segment.kind === 'actor_utterance') {
        return {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: event.actorId,
          addressedCharacterIds: event.audienceCharacterIds,
          text: segment.text,
        };
      }
      return {
        kind:
          segment.kind === 'player_input'
            ? 'player_input'
            : segment.kind === 'system'
              ? 'system'
              : 'stage_direction',
        phase: segment.kind === 'observable_action' ? 'action_result' : 'current_scene',
        text: segment.text,
      };
    }),
  };
}

export function migrateWorldStateV5(value: unknown): WorldState {
  const object = readObject(value, 'WorldStateV5');
  assertExactKeys(object, V5_WORLD_KEYS, 'WorldStateV5');
  const version = readInteger(object.schemaVersion, 'WorldStateV5.schemaVersion');
  if (version !== 5) throw new RangeError(`Unsupported WorldState migration version: ${version}`);
  const migrated = {
    ...object,
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    eventLog: readArray(object.eventLog, 'WorldStateV5.eventLog', { maxLength: 10_000 }).map(
      migrateEvent,
    ),
    campaign: initialWorldCampaignState(
      readInteger(object.simulationTimeMs, 'WorldStateV5.simulationTimeMs', { min: 0 }),
    ),
  };
  for (const event of migrated.eventLog) Reflect.deleteProperty(event, 'segments');
  return parseWorldState(migrated);
}
