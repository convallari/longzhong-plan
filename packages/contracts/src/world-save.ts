import type { SaveSlotId } from './ids';
import { stableId } from './ids';
import { assertExactKeys, readInteger, readObject, readString } from './validation';
import type { WorldState } from './world';
import { parseWorldState } from './world-state';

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

export interface WorldSavePort {
  listSlots(): Promise<readonly SaveSlotId[]>;
  read(slotId: SaveSlotId): Promise<WorldSaveEnvelope | null>;
  write(save: WorldSaveEnvelope): Promise<void>;
  delete(slotId: SaveSlotId): Promise<void>;
}
