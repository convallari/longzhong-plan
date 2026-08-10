import { describe, expect, it, vi } from 'vitest';

import { createGameWebConfig } from '../../apps/game-web/src/config';
import { GameWebController } from '../../apps/game-web/src/controller';
import { BrowserSaveError } from '../../apps/game-web/src/storage/browser-save-error';
import { LocalStorageSavePort } from '../../apps/game-web/src/storage/local-storage-save-port';
import {
  acquireWriterSession,
  isNamespaceStorageChange,
  type SessionLockManager,
} from '../../apps/game-web/src/storage/writer-session';
import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import {
  parseSaveEnvelope,
  stableId,
  type SaveEnvelope,
  type SavePort,
  type SaveSlotId,
} from '../../packages/contracts/src/index';
import { createFirstSliceInitialState } from '../../packages/game-domain/src/index';
import { MemorySavePort } from '../../packages/game-runtime/src/index';

class FakeStorage implements Storage {
  readonly values = new Map<string, string>();
  writeError: unknown = null;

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
    if (this.writeError !== null) throw this.writeError;
    this.values.set(key, value);
  }
}

class FakeLockManager implements SessionLockManager {
  private readonly held = new Set<string>();

  async request(
    name: string,
    _options: { readonly mode: 'exclusive'; readonly ifAvailable: true },
    callback: (lock: object | null) => Promise<void>,
  ): Promise<void> {
    if (this.held.has(name)) {
      await callback(null);
      return;
    }
    this.held.add(name);
    try {
      await callback({ name });
    } finally {
      this.held.delete(name);
    }
  }
}

class FailingSavePort implements SavePort {
  readonly memory = new MemorySavePort();
  failWrites = false;

  listSlots() {
    return this.memory.listSlots();
  }

  read(slotId: SaveSlotId) {
    return this.memory.read(slotId);
  }

  async write(save: SaveEnvelope): Promise<void> {
    if (this.failWrites) throw new BrowserSaveError('quota', 'quota');
    await this.memory.write(save);
  }

  delete(slotId: SaveSlotId) {
    return this.memory.delete(slotId);
  }
}

const slotId = stableId.saveSlot('slot.browser-storage');

function save(slot: SaveSlotId = slotId): SaveEnvelope {
  return parseSaveEnvelope({
    contractVersion: 2,
    slotId: slot,
    contentVersion: FIRST_SLICE_CONTENT_VERSION,
    createdAtMs: 100,
    updatedAtMs: 100,
    state: createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION),
  });
}

describe('game-web localStorage SavePort', () => {
  it('isolates namespaces and round-trips cloned v2 saves', async () => {
    const storage = new FakeStorage();
    const port = new LocalStorageSavePort(storage, 'longzhong:test:game-web', () => undefined);
    storage.setItem('longzhong:production:game-web:save:slot.other', JSON.stringify(save()));

    const input = save();
    await port.write(input);
    (input.state.confirmedFacts as Record<string, unknown>)['fact.test.mutated'] = true;
    const firstRead = (await port.read(slotId))!;
    (firstRead.state.confirmedFacts as Record<string, unknown>)['fact.test.read-mutation'] = true;

    expect(await port.listSlots()).toEqual([slotId]);
    expect((await port.read(slotId))?.state.confirmedFacts).toEqual({});
  });

  it('rejects corrupt and mismatched slot payloads without guessing', async () => {
    const storage = new FakeStorage();
    const port = new LocalStorageSavePort(storage, 'longzhong:test:game-web', () => undefined);
    storage.setItem(`${port.keyPrefix}${slotId}`, '{broken');
    await expect(port.read(slotId)).rejects.toMatchObject({ code: 'corrupt' });

    const otherSlot = stableId.saveSlot('slot.browser-other');
    storage.setItem(`${port.keyPrefix}${slotId}`, JSON.stringify(save(otherSlot)));
    await expect(port.read(slotId)).rejects.toMatchObject({ code: 'slot_mismatch' });
  });

  it('keeps old data on quota failure and enforces the writer guard', async () => {
    const storage = new FakeStorage();
    let writable = true;
    const port = new LocalStorageSavePort(storage, 'longzhong:test:game-web', () => {
      if (!writable) throw new BrowserSaveError('writer_lock_lost', 'lost');
    });
    await port.write(save());
    const before = storage.getItem(`${port.keyPrefix}${slotId}`);
    storage.writeError = new DOMException('full', 'QuotaExceededError');
    await expect(port.write({ ...save(), updatedAtMs: 101 })).rejects.toMatchObject({
      code: 'quota',
    });
    expect(storage.getItem(`${port.keyPrefix}${slotId}`)).toBe(before);

    storage.writeError = null;
    writable = false;
    await expect(port.delete(slotId)).rejects.toMatchObject({ code: 'writer_lock_lost' });
    expect(storage.getItem(`${port.keyPrefix}${slotId}`)).toBe(before);
  });
});

describe('game-web browser writer session', () => {
  it('allows one writer, reports a second as busy, and releases cleanly', async () => {
    const manager = new FakeLockManager();
    const first = await acquireWriterSession(manager, 'longzhong:test:writer');
    const second = await acquireWriterSession(manager, 'longzhong:test:writer');

    expect(first.status).toBe('acquired');
    expect(second).toEqual({ status: 'busy' });
    if (first.status === 'acquired') await first.session.close();

    const third = await acquireWriterSession(manager, 'longzhong:test:writer');
    expect(third.status).toBe('acquired');
    if (third.status === 'acquired') await third.session.close();
  });

  it('fails closed without Web Locks and detects only matching storage changes', async () => {
    expect(await acquireWriterSession(undefined, 'longzhong:test:writer')).toEqual({
      status: 'unsupported',
    });
    const storage = new FakeStorage();
    expect(
      isNamespaceStorageChange(
        { storageArea: storage, key: 'longzhong:test:game-web:save:slot.one' },
        storage,
        'longzhong:test:game-web:save:',
      ),
    ).toBe(true);
    expect(
      isNamespaceStorageChange(
        { storageArea: storage, key: 'longzhong:production:game-web:save:slot.one' },
        storage,
        'longzhong:test:game-web:save:',
      ),
    ).toBe(false);
  });
});

describe('game-web controller save retry', () => {
  it('reuses the original CommandId after a failed browser write', async () => {
    const savePort = new FailingSavePort();
    const commandId = vi.fn(() => 'command.game-web.fixed-retry');
    const controller = new GameWebController(savePort, { nowMs: () => 200 }, commandId);
    const view = await controller.startNew(slotId);
    const accept = view.options[0]!;
    savePort.failWrites = true;

    await expect(controller.dispatchOption(accept)).rejects.toMatchObject({ code: 'quota' });
    expect(controller.hasPendingRetry()).toBe(true);
    savePort.failWrites = false;
    const retried = await controller.retryPending();

    expect(retried.status).toBe('applied');
    expect(retried.view.sequence).toBe(1);
    expect(commandId).toHaveBeenCalledTimes(1);
    expect((await savePort.read(slotId))?.state.processedCommandIds).toEqual([
      'command.game-web.fixed-retry',
    ]);
  });

  it('can explicitly discard a failed action before leaving its save context', async () => {
    const savePort = new FailingSavePort();
    const controller = new GameWebController(savePort, { nowMs: () => 200 }, () =>
      stableId.command('command.game-web.discarded'),
    );
    const view = await controller.startNew(slotId);
    savePort.failWrites = true;
    await expect(controller.dispatchOption(view.options[0]!)).rejects.toMatchObject({
      code: 'quota',
    });

    controller.discardPendingRetry();

    expect(controller.hasPendingRetry()).toBe(false);
    await expect(controller.retryPending()).rejects.toThrow('There is no pending action');
  });

  it('never carries a failed action into another loaded slot', async () => {
    const savePort = new FailingSavePort();
    const otherSlot = stableId.saveSlot('slot.browser-storage.other');
    await savePort.write(save(otherSlot));
    let commandSequence = 0;
    const commandId = vi.fn(() =>
      stableId.command(`command.game-web.slot-switch-${(commandSequence += 1)}`),
    );
    const controller = new GameWebController(savePort, { nowMs: () => 200 }, commandId);
    const firstView = await controller.startNew(slotId);
    savePort.failWrites = true;
    await expect(controller.dispatchOption(firstView.options[0]!)).rejects.toMatchObject({
      code: 'quota',
    });

    savePort.failWrites = false;
    const otherView = await controller.load(otherSlot);
    expect(controller.hasPendingRetry()).toBe(false);
    await expect(controller.retryPending()).rejects.toThrow('There is no pending action');
    const result = await controller.dispatchOption(otherView.options[0]!);

    expect(result.status).toBe('applied');
    expect(commandId).toHaveBeenCalledTimes(2);
    expect((await savePort.read(otherSlot))?.state.processedCommandIds).toEqual([
      'command.game-web.slot-switch-2',
    ]);
  });

  it('does not offer save retry for an unexpected program failure', async () => {
    const savePort = new FailingSavePort();
    const controller = new GameWebController(savePort, { nowMs: () => 200 }, () =>
      stableId.command('command.game-web.program-failure'),
    );
    const view = await controller.startNew(slotId);
    vi.spyOn(savePort, 'write').mockRejectedValueOnce(new Error('unexpected failure'));

    await expect(controller.dispatchOption(view.options[0]!)).rejects.toThrow('unexpected failure');

    expect(controller.hasPendingRetry()).toBe(false);
  });
});

describe('game-web environment configuration', () => {
  it('builds environment-isolated configuration without live services', () => {
    expect(createGameWebConfig('preview')).toMatchObject({
      environment: 'preview',
      saveNamespace: 'longzhong:preview:game-web',
      ai: { mode: 'disabled' },
      community: { enabled: false },
    });
  });

  it('enables the supplier-neutral live port only when a gateway URL is injected', () => {
    expect(createGameWebConfig('development', 'http://127.0.0.1:8787')).toMatchObject({
      environment: 'development',
      ai: { mode: 'live', gatewayUrl: 'http://127.0.0.1:8787' },
    });
  });
});
