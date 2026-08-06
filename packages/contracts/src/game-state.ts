import type { GameState, MetricKey } from './game';
import { GAME_STATE_SCHEMA_VERSION, METRIC_KEYS } from './game';
import { stableId } from './ids';
import type { JsonValue } from './json';
import { parseJsonValue } from './json';
import { assertExactKeys, readArray, readInteger, readObject, readString } from './validation';

function parseMetrics(value: unknown): Readonly<Record<MetricKey, number>> {
  const object = readObject(value, 'GameState.metrics');
  assertExactKeys(object, METRIC_KEYS, 'GameState.metrics');

  return Object.fromEntries(
    METRIC_KEYS.map((key) => [
      key,
      readInteger(object[key], `GameState.metrics.${key}`, { min: 0, max: 100 }),
    ]),
  ) as unknown as Readonly<Record<MetricKey, number>>;
}

function parseFacts(value: unknown): Readonly<Record<string, JsonValue>> {
  const object = readObject(value, 'GameState.confirmedFacts');
  if (Object.keys(object).length > 500) {
    throw new RangeError('GameState.confirmedFacts may contain at most 500 entries');
  }

  return Object.fromEntries(
    Object.entries(object).map(([key, fact]) => [
      key,
      parseJsonValue(fact, `GameState.confirmedFacts.${key}`),
    ]),
  );
}

export function parseGameState(value: unknown): GameState {
  const object = readObject(value, 'GameState');
  assertExactKeys(
    object,
    [
      'schemaVersion',
      'contentVersion',
      'chapterId',
      'actId',
      'sceneId',
      'metrics',
      'confirmedFacts',
      'consumedActionIds',
      'activeRoleId',
      'sequence',
    ],
    'GameState',
  );

  const version = readInteger(object.schemaVersion, 'GameState.schemaVersion');
  if (version !== GAME_STATE_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported GameState schema version: ${version}`);
  }

  const activeRoleId =
    object.activeRoleId === null
      ? null
      : readString(object.activeRoleId, 'GameState.activeRoleId', { maxLength: 80 });

  return {
    schemaVersion: GAME_STATE_SCHEMA_VERSION,
    contentVersion: readString(object.contentVersion, 'GameState.contentVersion', {
      maxLength: 80,
    }),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    metrics: parseMetrics(object.metrics),
    confirmedFacts: parseFacts(object.confirmedFacts),
    consumedActionIds: readArray(object.consumedActionIds, 'GameState.consumedActionIds', {
      maxLength: 2_000,
    }).map((id) => stableId.action(id)),
    activeRoleId,
    sequence: readInteger(object.sequence, 'GameState.sequence', { min: 0 }),
  };
}
