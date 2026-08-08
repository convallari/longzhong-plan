import {
  migrateSaveEnvelope,
  parseSaveEnvelope,
  stableId,
  type SaveEnvelope,
  type SavePort,
  type SaveSlotId,
} from '@longzhong/contracts';

import { BrowserSaveError } from './browser-save-error';

function storageFailure(error: unknown): BrowserSaveError {
  const quota = error instanceof DOMException && error.name === 'QuotaExceededError';
  return new BrowserSaveError(
    quota ? 'quota' : 'storage_unavailable',
    quota ? 'Browser storage quota was exceeded' : 'Browser storage is unavailable',
    { cause: error },
  );
}

export class LocalStorageSavePort implements SavePort {
  readonly keyPrefix: string;

  constructor(
    private readonly storage: Storage,
    saveNamespace: string,
    private readonly assertWritable: () => void,
  ) {
    this.keyPrefix = `${saveNamespace}:save:`;
  }

  private key(slotId: SaveSlotId): string {
    return `${this.keyPrefix}${slotId}`;
  }

  async listSlots(): Promise<readonly SaveSlotId[]> {
    try {
      const slotIds: SaveSlotId[] = [];
      for (let index = 0; index < this.storage.length; index += 1) {
        const key = this.storage.key(index);
        if (key === null || !key.startsWith(this.keyPrefix)) continue;
        try {
          slotIds.push(stableId.saveSlot(key.slice(this.keyPrefix.length)));
        } catch {
          // Ignore malformed foreign keys; they cannot name a valid SavePort slot.
        }
      }
      return [...new Set(slotIds)].sort();
    } catch (error) {
      throw storageFailure(error);
    }
  }

  async read(slotId: SaveSlotId): Promise<SaveEnvelope | null> {
    let serialized: string | null;
    try {
      serialized = this.storage.getItem(this.key(slotId));
    } catch (error) {
      throw storageFailure(error);
    }
    if (serialized === null) return null;
    let envelope: SaveEnvelope;
    try {
      envelope = migrateSaveEnvelope(JSON.parse(serialized));
    } catch (error) {
      throw new BrowserSaveError('corrupt', `Save slot ${slotId} is corrupt`, { cause: error });
    }
    if (envelope.slotId !== slotId) {
      throw new BrowserSaveError('slot_mismatch', `Save slot ${slotId} contains another slot`);
    }
    return migrateSaveEnvelope(JSON.parse(JSON.stringify(envelope)));
  }

  async write(save: SaveEnvelope): Promise<void> {
    this.assertWritable();
    const parsed = parseSaveEnvelope(save);
    const serialized = JSON.stringify(parsed);
    try {
      this.storage.setItem(this.key(parsed.slotId), serialized);
    } catch (error) {
      throw storageFailure(error);
    }
  }

  async delete(slotId: SaveSlotId): Promise<void> {
    this.assertWritable();
    try {
      this.storage.removeItem(this.key(slotId));
    } catch (error) {
      throw storageFailure(error);
    }
  }
}
