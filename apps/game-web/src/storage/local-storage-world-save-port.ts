import {
  parseWorldSaveEnvelope,
  stableId,
  type SaveSlotId,
  type WorldSaveEnvelope,
  type WorldSavePort,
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

export class LocalStorageWorldSavePort implements WorldSavePort {
  readonly keyPrefix: string;

  constructor(
    private readonly storage: Storage,
    saveNamespace: string,
    private readonly assertWritable: () => void,
  ) {
    this.keyPrefix = `${saveNamespace}:world-save-v3:`;
  }

  private key(slotId: SaveSlotId): string {
    return `${this.keyPrefix}${slotId}`;
  }

  async listSlots(): Promise<readonly SaveSlotId[]> {
    try {
      const slots: SaveSlotId[] = [];
      for (let index = 0; index < this.storage.length; index += 1) {
        const key = this.storage.key(index);
        if (key === null || !key.startsWith(this.keyPrefix)) continue;
        try {
          slots.push(stableId.saveSlot(key.slice(this.keyPrefix.length)));
        } catch {
          // Foreign malformed keys never become save slots.
        }
      }
      return [...new Set(slots)].sort();
    } catch (error) {
      throw storageFailure(error);
    }
  }

  async read(slotId: SaveSlotId): Promise<WorldSaveEnvelope | null> {
    let serialized: string | null;
    try {
      serialized = this.storage.getItem(this.key(slotId));
    } catch (error) {
      throw storageFailure(error);
    }
    if (serialized === null) return null;
    try {
      const envelope = parseWorldSaveEnvelope(JSON.parse(serialized));
      if (envelope.slotId !== slotId) throw new TypeError('World save slot mismatch');
      return parseWorldSaveEnvelope(JSON.parse(JSON.stringify(envelope)));
    } catch (error) {
      throw new BrowserSaveError('corrupt', `World save ${slotId} is corrupt`, { cause: error });
    }
  }

  async write(save: WorldSaveEnvelope): Promise<void> {
    this.assertWritable();
    const parsed = parseWorldSaveEnvelope(save);
    try {
      this.storage.setItem(this.key(parsed.slotId), JSON.stringify(parsed));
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
