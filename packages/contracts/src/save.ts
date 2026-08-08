import type { GameState } from './game';
import { GAME_STATE_SCHEMA_VERSION } from './game';
import { parseGameState } from './game-state';
import type { SaveSlotId } from './ids';
import { stableId } from './ids';
import type { JsonValue } from './json';
import { parseJsonValue } from './json';
import { assertExactKeys, readArray, readInteger, readObject, readString } from './validation';

export const SAVE_CONTRACT_VERSION = 2 as const;

const LEGACY_METRIC_KEYS = [
  'war_readiness',
  'liu_bei_trust',
  'zhuge_liang_recognition',
  'officer_cohesion',
] as const;

export interface SaveEnvelope {
  readonly contractVersion: typeof SAVE_CONTRACT_VERSION;
  readonly slotId: SaveSlotId;
  readonly contentVersion: string;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly state: GameState;
  readonly checksum?: string;
}

interface EnvelopeFields {
  readonly slotId: SaveSlotId;
  readonly contentVersion: string;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly checksum?: string;
}

interface LegacyGameStateV1 {
  readonly contentVersion: string;
  readonly chapterId: string;
  readonly actId: string;
  readonly sceneId: string;
  readonly confirmedFacts: Readonly<Record<string, JsonValue>>;
  readonly consumedActionIds: readonly string[];
  readonly activeRoleId: string | null;
  readonly sequence: number;
}

function parseEnvelopeFields(object: Record<string, unknown>, context: string): EnvelopeFields {
  const createdAtMs = readInteger(object.createdAtMs, `${context}.createdAtMs`, { min: 0 });
  const updatedAtMs = readInteger(object.updatedAtMs, `${context}.updatedAtMs`, { min: 0 });
  if (updatedAtMs < createdAtMs) {
    throw new RangeError(`${context}.updatedAtMs cannot be earlier than createdAtMs`);
  }

  const base = {
    slotId: stableId.saveSlot(object.slotId),
    contentVersion: readString(object.contentVersion, `${context}.contentVersion`, {
      maxLength: 80,
    }),
    createdAtMs,
    updatedAtMs,
  };
  if (object.checksum === undefined) {
    return base;
  }
  return {
    ...base,
    checksum: readString(object.checksum, `${context}.checksum`, {
      minLength: 8,
      maxLength: 128,
    }),
  };
}

function assertEnvelopeKeys(object: Record<string, unknown>, context: string): void {
  assertExactKeys(
    object,
    [
      'contractVersion',
      'slotId',
      'contentVersion',
      'createdAtMs',
      'updatedAtMs',
      'state',
      'checksum',
    ],
    context,
  );
}

function assertMatchingContentVersion(envelopeVersion: string, stateVersion: string): void {
  if (envelopeVersion !== stateVersion) {
    throw new TypeError('SaveEnvelope contentVersion must match GameState contentVersion');
  }
}

function parseLegacyGameStateV1(value: unknown): LegacyGameStateV1 {
  const object = readObject(value, 'LegacyGameStateV1');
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
    'LegacyGameStateV1',
  );
  if (readInteger(object.schemaVersion, 'LegacyGameStateV1.schemaVersion') !== 1) {
    throw new RangeError('Unsupported legacy GameState schema version');
  }
  const metrics = readObject(object.metrics, 'LegacyGameStateV1.metrics');
  assertExactKeys(metrics, LEGACY_METRIC_KEYS, 'LegacyGameStateV1.metrics');
  for (const key of LEGACY_METRIC_KEYS) {
    readInteger(metrics[key], `LegacyGameStateV1.metrics.${key}`, { min: 0, max: 100 });
  }

  const factsObject = readObject(object.confirmedFacts, 'LegacyGameStateV1.confirmedFacts');
  if (Object.keys(factsObject).length > 500) {
    throw new RangeError('LegacyGameStateV1.confirmedFacts may contain at most 500 entries');
  }
  const confirmedFacts = Object.fromEntries(
    Object.entries(factsObject).map(([key, fact]) => {
      stableId.fact(key);
      return [key, parseJsonValue(fact, `LegacyGameStateV1.confirmedFacts.${key}`)];
    }),
  );
  const consumedActionIds = readArray(
    object.consumedActionIds,
    'LegacyGameStateV1.consumedActionIds',
    { maxLength: 2_000 },
  ).map(stableId.action);
  if (new Set(consumedActionIds).size !== consumedActionIds.length) {
    throw new TypeError('LegacyGameStateV1.consumedActionIds must not contain duplicate IDs');
  }

  return {
    contentVersion: readString(object.contentVersion, 'LegacyGameStateV1.contentVersion', {
      maxLength: 80,
    }),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    confirmedFacts,
    consumedActionIds,
    activeRoleId:
      object.activeRoleId === null
        ? null
        : readString(object.activeRoleId, 'LegacyGameStateV1.activeRoleId', { maxLength: 80 }),
    sequence: readInteger(object.sequence, 'LegacyGameStateV1.sequence', { min: 0 }),
  };
}

export function parseSaveEnvelope(value: unknown): SaveEnvelope {
  const object = readObject(value, 'SaveEnvelope');
  assertEnvelopeKeys(object, 'SaveEnvelope');
  const version = readInteger(object.contractVersion, 'SaveEnvelope.contractVersion');
  if (version !== SAVE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported SaveEnvelope contract version: ${version}`);
  }

  const fields = parseEnvelopeFields(object, 'SaveEnvelope');
  const state = parseGameState(object.state);
  assertMatchingContentVersion(fields.contentVersion, state.contentVersion);
  return { contractVersion: SAVE_CONTRACT_VERSION, ...fields, state };
}

export function migrateSaveEnvelope(value: unknown): SaveEnvelope {
  const object = readObject(value, 'SaveEnvelope');
  assertEnvelopeKeys(object, 'SaveEnvelope');
  const version = readInteger(object.contractVersion, 'SaveEnvelope.contractVersion');
  if (version === SAVE_CONTRACT_VERSION) {
    return parseSaveEnvelope(value);
  }
  if (version !== 1) {
    throw new RangeError(`Unsupported SaveEnvelope contract version: ${version}`);
  }

  const fields = parseEnvelopeFields(object, 'LegacySaveEnvelopeV1');
  const legacyState = parseLegacyGameStateV1(object.state);
  assertMatchingContentVersion(fields.contentVersion, legacyState.contentVersion);

  const migrated: SaveEnvelope = {
    contractVersion: SAVE_CONTRACT_VERSION,
    slotId: fields.slotId,
    contentVersion: fields.contentVersion,
    createdAtMs: fields.createdAtMs,
    updatedAtMs: fields.updatedAtMs,
    state: {
      schemaVersion: GAME_STATE_SCHEMA_VERSION,
      contentVersion: legacyState.contentVersion,
      chapterId: stableId.chapter(legacyState.chapterId),
      actId: stableId.act(legacyState.actId),
      sceneId: stableId.scene(legacyState.sceneId),
      confirmedFacts: legacyState.confirmedFacts,
      consumedActionIds: legacyState.consumedActionIds.map(stableId.action),
      processedCommandIds: [],
      playerState: {
        roleId: legacyState.activeRoleId === null ? null : stableId.role(legacyState.activeRoleId),
        dutyIds: [],
      },
      knowledge: [],
      characterStates: [],
      memories: [],
      openMatters: [],
      sequence: legacyState.sequence,
    },
  };

  // v1 checksums cover a different payload and must not survive structural migration.
  return parseSaveEnvelope(migrated);
}
