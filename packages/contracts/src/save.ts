import type { GameState } from './game';
import { parseGameState } from './game-state';
import type { SaveSlotId } from './ids';
import { stableId } from './ids';
import { assertExactKeys, readInteger, readObject, readString } from './validation';

export const SAVE_CONTRACT_VERSION = 1 as const;

export interface SaveEnvelope {
  readonly contractVersion: typeof SAVE_CONTRACT_VERSION;
  readonly slotId: SaveSlotId;
  readonly contentVersion: string;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly state: GameState;
  readonly checksum?: string;
}

export function parseSaveEnvelope(value: unknown): SaveEnvelope {
  const object = readObject(value, 'SaveEnvelope');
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
    'SaveEnvelope',
  );

  const version = readInteger(object.contractVersion, 'SaveEnvelope.contractVersion');
  if (version !== SAVE_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported SaveEnvelope contract version: ${version}`);
  }

  const createdAtMs = readInteger(object.createdAtMs, 'SaveEnvelope.createdAtMs', { min: 0 });
  const updatedAtMs = readInteger(object.updatedAtMs, 'SaveEnvelope.updatedAtMs', { min: 0 });
  if (updatedAtMs < createdAtMs) {
    throw new RangeError('SaveEnvelope.updatedAtMs cannot be earlier than createdAtMs');
  }

  const base = {
    contractVersion: SAVE_CONTRACT_VERSION,
    slotId: stableId.saveSlot(object.slotId),
    contentVersion: readString(object.contentVersion, 'SaveEnvelope.contentVersion', {
      maxLength: 80,
    }),
    createdAtMs,
    updatedAtMs,
    state: parseGameState(object.state),
  };

  if (object.checksum === undefined) {
    return base;
  }

  return {
    ...base,
    checksum: readString(object.checksum, 'SaveEnvelope.checksum', {
      minLength: 8,
      maxLength: 128,
    }),
  };
}
