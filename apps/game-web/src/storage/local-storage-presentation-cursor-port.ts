import type { SaveSlotId } from '@longzhong/contracts';
import {
  parseFirstSlicePresentationCursor,
  type FirstSlicePresentationCursor,
  type PresentationCursorPort,
} from '@longzhong/game-runtime';

import { BrowserSaveError } from './browser-save-error';

function storageFailure(error: unknown): BrowserSaveError {
  const quota = error instanceof DOMException && error.name === 'QuotaExceededError';
  return new BrowserSaveError(
    quota ? 'quota' : 'storage_unavailable',
    quota ? 'Browser storage quota was exceeded' : 'Browser storage is unavailable',
    { cause: error },
  );
}

export class LocalStoragePresentationCursorPort implements PresentationCursorPort {
  readonly keyPrefix: string;

  constructor(
    private readonly storage: Storage,
    saveNamespace: string,
    private readonly assertWritable: () => void,
  ) {
    this.keyPrefix = `${saveNamespace}:cursor:`;
  }

  private key(slotId: SaveSlotId): string {
    return `${this.keyPrefix}${slotId}`;
  }

  async read(slotId: SaveSlotId): Promise<unknown | null> {
    try {
      const serialized = this.storage.getItem(this.key(slotId));
      return serialized === null ? null : JSON.parse(serialized);
    } catch {
      return null;
    }
  }

  async write(cursor: FirstSlicePresentationCursor): Promise<void> {
    this.assertWritable();
    const parsed = parseFirstSlicePresentationCursor(cursor);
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
