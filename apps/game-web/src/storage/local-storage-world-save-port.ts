import {
  parseWorldSaveEnvelope,
  parseOrMigrateWorldSaveEnvelope,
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
  readonly migratableKeyPrefix: string;
  readonly legacyKeyPrefixes: readonly string[];

  constructor(
    private readonly storage: Storage,
    saveNamespace: string,
    private readonly assertWritable: () => void,
  ) {
    this.keyPrefix = `${saveNamespace}:world-save-v8:`;
    this.migratableKeyPrefix = `${saveNamespace}:world-save-v7:`;
    this.legacyKeyPrefixes = [
      `${saveNamespace}:world-save-v6:`,
      `${saveNamespace}:world-save-v5:`,
      `${saveNamespace}:world-save-v4:`,
      `${saveNamespace}:world-save-v3:`,
    ];
  }

  private key(slotId: SaveSlotId): string {
    return `${this.keyPrefix}${slotId}`;
  }

  private migratableKey(slotId: SaveSlotId): string {
    return `${this.migratableKeyPrefix}${slotId}`;
  }

  async listSlots(): Promise<readonly SaveSlotId[]> {
    try {
      const slots: SaveSlotId[] = [];
      for (let index = 0; index < this.storage.length; index += 1) {
        const key = this.storage.key(index);
        const prefix = [this.keyPrefix, this.migratableKeyPrefix].find((candidate) =>
          key?.startsWith(candidate),
        );
        if (key === null || prefix === undefined) continue;
        try {
          slots.push(stableId.saveSlot(key.slice(prefix.length)));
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
      serialized =
        this.storage.getItem(this.key(slotId)) ?? this.storage.getItem(this.migratableKey(slotId));
    } catch (error) {
      throw storageFailure(error);
    }
    if (serialized === null) return null;
    try {
      const envelope = parseOrMigrateWorldSaveEnvelope(JSON.parse(serialized));
      if (envelope.slotId !== slotId) throw new TypeError('World save slot mismatch');
      return parseWorldSaveEnvelope(JSON.parse(JSON.stringify(envelope)));
    } catch (error) {
      throw new BrowserSaveError('corrupt', `World save ${slotId} is corrupt`, { cause: error });
    }
  }

  async listIncompatibleSlots(): Promise<readonly SaveSlotId[]> {
    const slots: SaveSlotId[] = [];
    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      const prefix = this.legacyKeyPrefixes.find((candidate) => key?.startsWith(candidate));
      if (key === null || prefix === undefined) continue;
      try {
        slots.push(stableId.saveSlot(key.slice(prefix.length)));
      } catch {
        // Foreign malformed keys never become player save records.
      }
    }
    return [...new Set(slots)].sort();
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
      this.storage.removeItem(this.migratableKey(slotId));
    } catch (error) {
      throw storageFailure(error);
    }
  }

  async deleteIncompatible(slotId: SaveSlotId): Promise<void> {
    this.assertWritable();
    try {
      for (const prefix of this.legacyKeyPrefixes) {
        this.storage.removeItem(`${prefix}${slotId}`);
      }
    } catch (error) {
      throw storageFailure(error);
    }
  }
}
