import type { SaveSlotId } from './ids';
import { stableId } from './ids';
import { assertExactKeys, readInteger, readObject, readString } from './validation';
import type { WorldState } from './world';
import { parseWorldState } from './world-state';
import { migrateWorldStateV3 } from './world-v3-migration';
import { migrateWorldStateV4 } from './world-v4-migration';
import { migrateWorldStateV5 } from './world-v5-migration';
import { migrateWorldStateV7 } from './world-v7-migration';

export const WORLD_SAVE_CONTRACT_VERSION = 8 as const;

export interface WorldSaveEnvelope {
  readonly contractVersion: typeof WORLD_SAVE_CONTRACT_VERSION;
  readonly slotId: SaveSlotId;
  readonly contentVersion: string;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly state: WorldState;
}

export function parseWorldSaveEnvelope(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelope');
  assertExactKeys(
    object,
    ['contractVersion', 'slotId', 'contentVersion', 'createdAtMs', 'updatedAtMs', 'state'],
    'WorldSaveEnvelope',
  );
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelope.contractVersion');
  if (version !== WORLD_SAVE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported WorldSaveEnvelope version: ${version}`);
  }
  const createdAtMs = readInteger(object.createdAtMs, 'WorldSaveEnvelope.createdAtMs', { min: 0 });
  const updatedAtMs = readInteger(object.updatedAtMs, 'WorldSaveEnvelope.updatedAtMs', { min: 0 });
  if (updatedAtMs < createdAtMs) throw new RangeError('WorldSaveEnvelope updatedAtMs is invalid');
  const contentVersion = readString(object.contentVersion, 'WorldSaveEnvelope.contentVersion', {
    minLength: 1,
    maxLength: 80,
  });
  const state = parseWorldState(object.state);
  if (state.contentVersion !== contentVersion) {
    throw new TypeError('WorldSaveEnvelope content version mismatch');
  }
  return {
    contractVersion: WORLD_SAVE_CONTRACT_VERSION,
    slotId: stableId.saveSlot(object.slotId),
    contentVersion,
    createdAtMs,
    updatedAtMs,
    state,
  };
}

export function migrateWorldSaveEnvelopeV3(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelopeV3');
  assertExactKeys(
    object,
    ['contractVersion', 'slotId', 'contentVersion', 'createdAtMs', 'updatedAtMs', 'state'],
    'WorldSaveEnvelopeV3',
  );
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelopeV3.contractVersion');
  if (version !== 3) {
    throw new RangeError(`Unsupported WorldSaveEnvelope migration version: ${version}`);
  }
  const state = migrateWorldStateV3(object.state);
  return parseWorldSaveEnvelope({
    ...object,
    contractVersion: WORLD_SAVE_CONTRACT_VERSION,
    state,
  });
}

export function migrateWorldSaveEnvelopeV4(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelopeV4');
  assertExactKeys(
    object,
    ['contractVersion', 'slotId', 'contentVersion', 'createdAtMs', 'updatedAtMs', 'state'],
    'WorldSaveEnvelopeV4',
  );
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelopeV4.contractVersion');
  if (version !== 4) {
    throw new RangeError(`Unsupported WorldSaveEnvelope migration version: ${version}`);
  }
  return parseWorldSaveEnvelope({
    ...object,
    contractVersion: WORLD_SAVE_CONTRACT_VERSION,
    state: migrateWorldStateV4(object.state),
  });
}

export function migrateWorldSaveEnvelopeV5(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelopeV5');
  assertExactKeys(
    object,
    ['contractVersion', 'slotId', 'contentVersion', 'createdAtMs', 'updatedAtMs', 'state'],
    'WorldSaveEnvelopeV5',
  );
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelopeV5.contractVersion');
  if (version !== 5) {
    throw new RangeError(`Unsupported WorldSaveEnvelope migration version: ${version}`);
  }
  return parseWorldSaveEnvelope({
    ...object,
    contractVersion: WORLD_SAVE_CONTRACT_VERSION,
    state: migrateWorldStateV5(object.state),
  });
}

export function migrateWorldSaveEnvelopeV7(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelopeV7');
  assertExactKeys(
    object,
    ['contractVersion', 'slotId', 'contentVersion', 'createdAtMs', 'updatedAtMs', 'state'],
    'WorldSaveEnvelopeV7',
  );
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelopeV7.contractVersion');
  if (version !== 7) {
    throw new RangeError(`Unsupported WorldSaveEnvelope migration version: ${version}`);
  }
  return parseWorldSaveEnvelope({
    ...object,
    contractVersion: WORLD_SAVE_CONTRACT_VERSION,
    state: migrateWorldStateV7(object.state),
  });
}

export function parseOrMigrateWorldSaveEnvelope(value: unknown): WorldSaveEnvelope {
  const object = readObject(value, 'WorldSaveEnvelope');
  const version = readInteger(object.contractVersion, 'WorldSaveEnvelope.contractVersion');
  if (version === WORLD_SAVE_CONTRACT_VERSION) return parseWorldSaveEnvelope(value);
  if (version === 7) return migrateWorldSaveEnvelopeV7(value);
  throw new RangeError(`Unsupported WorldSaveEnvelope version: ${version}`);
}

export interface WorldSavePort {
  listSlots(): Promise<readonly SaveSlotId[]>;
  read(slotId: SaveSlotId): Promise<WorldSaveEnvelope | null>;
  write(save: WorldSaveEnvelope): Promise<void>;
  delete(slotId: SaveSlotId): Promise<void>;
}
