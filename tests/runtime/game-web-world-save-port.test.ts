import { describe, expect, it } from 'vitest';

import { LocalStorageWorldSavePort } from '../../apps/game-web/src/storage/local-storage-world-save-port';
import { stableId } from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';
import { createAct3WorldRuntime } from '../../packages/game-runtime/src/index';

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

describe('browser world save v6 namespace', () => {
  it('writes v6 records separately and migrates an accepted v5 record into that namespace', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.v5');
    const state = createAct3WorldInitialState('world-live-ai-005');
    const envelope = {
      contractVersion: 5,
      slotId,
      contentVersion: state.contentVersion,
      createdAtMs: 1,
      updatedAtMs: 1,
      state: { ...state, schemaVersion: 5, eventLog: [] },
    };
    storage.setItem(`${namespace}:world-save-v5:${slotId}`, JSON.stringify(envelope));
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);

    expect(port.keyPrefix).toBe(`${namespace}:world-save-v6:`);
    expect(await port.listSlots()).toEqual([slotId]);
    await port.read(slotId);
    expect(storage.getItem(`${namespace}:world-save-v6:${slotId}`)).not.toBeNull();
    expect(storage.getItem(`${namespace}:world-save-v5:${slotId}`)).toBeNull();
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });
    expect(await runtime.listSlots()).toContainEqual(
      expect.objectContaining({ slotId, compatible: true }),
    );
    expect((await runtime.load(slotId)).contentVersion).toBe('world-live-ai-006');
  });

  it('isolates a corrupt record so the directory stays usable and the record remains deletable', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.corrupt');
    storage.setItem(`${namespace}:world-save-v5:${slotId}`, '{not-json');
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ slotId, compatible: false, readable: false }),
    ]);
    expect(storage.getItem(`${namespace}:world-save-v5:${slotId}`)).toBe('{not-json');
    await runtime.deleteSlot(slotId);
    expect(storage.getItem(`${namespace}:world-save-v5:${slotId}`)).toBeNull();
  });
});
