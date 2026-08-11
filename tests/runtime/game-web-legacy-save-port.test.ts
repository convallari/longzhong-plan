import { describe, expect, it } from 'vitest';

import { LocalStorageLegacySavePort } from '../../apps/game-web/src/storage/local-storage-legacy-save-port';
import { stableId } from '../../packages/contracts/src/index';

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe('legacy fixed-flow record cleanup', () => {
  it('lists old slots without parsing their content and deletes save plus cursor', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:preview:game-web';
    storage.setItem(`${namespace}:save:slot.legacy.1`, '{not valid json');
    storage.setItem(`${namespace}:cursor:slot.legacy.1`, 'old cursor');
    storage.setItem(`${namespace}:world-save-v3:slot.world.1`, 'current world');
    const port = new LocalStorageLegacySavePort(storage, namespace, () => undefined);

    expect(await port.listSlots()).toEqual(['slot.legacy.1']);
    await port.delete(stableId.saveSlot('slot.legacy.1'));

    expect(storage.getItem(`${namespace}:save:slot.legacy.1`)).toBeNull();
    expect(storage.getItem(`${namespace}:cursor:slot.legacy.1`)).toBeNull();
    expect(storage.getItem(`${namespace}:world-save-v3:slot.world.1`)).toBe('current world');
  });
});
