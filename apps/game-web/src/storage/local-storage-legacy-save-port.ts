import { stableId, type SaveSlotId } from '@longzhong/contracts';

import { BrowserSaveError } from './browser-save-error';

function storageFailure(error: unknown): BrowserSaveError {
  return new BrowserSaveError('storage_unavailable', 'Browser storage is unavailable', {
    cause: error,
  });
}

/** Only identifies and deletes old fixed-flow records. It never reads or migrates them. */
export class LocalStorageLegacySavePort {
  private readonly savePrefix: string;
  private readonly cursorPrefix: string;

  constructor(
    private readonly storage: Storage,
    saveNamespace: string,
    private readonly assertWritable: () => void,
  ) {
    this.savePrefix = `${saveNamespace}:save:`;
    this.cursorPrefix = `${saveNamespace}:cursor:`;
  }

  async listSlots(): Promise<readonly SaveSlotId[]> {
    try {
      const slots: SaveSlotId[] = [];
      for (let index = 0; index < this.storage.length; index += 1) {
        const key = this.storage.key(index);
        if (key === null || !key.startsWith(this.savePrefix)) continue;
        try {
          slots.push(stableId.saveSlot(key.slice(this.savePrefix.length)));
        } catch {
          // Malformed foreign keys are not player save records.
        }
      }
      return [...new Set(slots)].sort();
    } catch (error) {
      throw storageFailure(error);
    }
  }

  async delete(slotId: SaveSlotId): Promise<void> {
    this.assertWritable();
    try {
      this.storage.removeItem(`${this.savePrefix}${slotId}`);
      this.storage.removeItem(`${this.cursorPrefix}${slotId}`);
    } catch (error) {
      throw storageFailure(error);
    }
  }
}
