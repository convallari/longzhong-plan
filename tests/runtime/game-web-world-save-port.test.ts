import { describe, expect, it } from 'vitest';

import { LocalStorageWorldSavePort } from '../../apps/game-web/src/storage/local-storage-world-save-port';
import {
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldSaveEnvelope,
  parseWorldState,
  stableId,
} from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  createCampaignWorldInitialState,
} from '../../packages/game-domain/src/index';
import { createCampaignWorldRuntime } from '../../packages/game-runtime/src/index';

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

describe('browser world save v8 namespace', () => {
  it('deletes current and incompatible records independently even when their slot IDs match', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.shared-id');
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });
    await runtime.startNew(slotId);
    const currentKey = `${namespace}:world-save-v8:${slotId}`;
    const incompatibleKey = `${namespace}:world-save-v6:${slotId}`;
    const currentSave = storage.getItem(currentKey)!;
    storage.setItem(incompatibleKey, '{"contractVersion":6}');

    await port.delete(slotId);

    expect(storage.getItem(currentKey)).toBeNull();
    expect(storage.getItem(incompatibleKey)).toBe('{"contractVersion":6}');

    storage.setItem(currentKey, currentSave);
    await port.deleteIncompatible(slotId);

    expect(storage.getItem(currentKey)).toBe(currentSave);
    expect(storage.getItem(incompatibleKey)).toBeNull();
  });

  it('keeps v6/v5 records visible as incompatible without migrating them', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.v5');
    const state = createCampaignWorldInitialState();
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

    expect(port.keyPrefix).toBe(`${namespace}:world-save-v8:`);
    expect(await port.listSlots()).toEqual([]);
    expect(await port.listIncompatibleSlots()).toEqual([slotId]);
    expect(await port.read(slotId)).toBeNull();
    expect(storage.getItem(`${namespace}:world-save-v8:${slotId}`)).toBeNull();
    expect(storage.getItem(`${namespace}:world-save-v5:${slotId}`)).not.toBeNull();
  });

  it('isolates a corrupt record so the directory stays usable and the record remains deletable', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.corrupt');
    storage.setItem(`${namespace}:world-save-v8:${slotId}`, '{not-json');
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ slotId, compatible: false, readable: false }),
    ]);
    expect(storage.getItem(`${namespace}:world-save-v8:${slotId}`)).toBe('{not-json');
    await runtime.deleteSlot(slotId);
    expect(storage.getItem(`${namespace}:world-save-v8:${slotId}`)).toBeNull();
  });
});

describe('browser world save presence normalization', () => {
  it('persists repaired act presence when loading an old roster-based save', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.premature-act-presence');
    const entered = SIX_ACT_WORLD_ADAPTERS.get('act4.third-visit').enter(
      createCampaignWorldInitialState(),
    );
    const legacyState = parseWorldState({
      ...entered,
      characterStates: entered.characterStates.map((character) =>
        character.characterId === 'zhuge-liang'
          ? {
              ...character,
              present: true,
              locationId: entered.playerState.locationId,
              nextDecisionAtMs: entered.simulationTimeMs,
            }
          : character,
      ),
    });
    const envelope = parseWorldSaveEnvelope({
      contractVersion: WORLD_SAVE_CONTRACT_VERSION,
      slotId,
      contentVersion: legacyState.contentVersion,
      createdAtMs: 1,
      updatedAtMs: 1,
      state: legacyState,
    });
    storage.setItem(`${namespace}:world-save-v8:${slotId}`, JSON.stringify(envelope));
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });

    await runtime.load(slotId);

    expect(
      (await port.read(slotId))?.state.characterStates.find(
        (character) => character.characterId === 'zhuge-liang',
      ),
    ).toMatchObject({ present: false });
  });
});

describe('browser world save v7 migration', () => {
  it('reads v7 into v8 without deleting the recoverable original', async () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const slotId = stableId.saveSlot('slot.world.v7-safe-migration');
    const current = createCampaignWorldInitialState();
    const legacy = {
      contractVersion: 7,
      slotId,
      contentVersion: current.contentVersion,
      createdAtMs: 1,
      updatedAtMs: 1,
      state: {
        ...current,
        schemaVersion: 7,
        campaign: {
          ...current.campaign,
          metrics: { intelligence: 50, coordination: 50, readiness: 50, standing: 50 },
          metricEvidence: [],
          playerSilenceCount: 0,
          timedOutDutyOpportunityIds: [],
        },
      },
    };
    const legacyKey = `${namespace}:world-save-v7:${slotId}`;
    storage.setItem(legacyKey, JSON.stringify(legacy));
    const port = new LocalStorageWorldSavePort(storage, namespace, () => undefined);

    expect(await port.listSlots()).toEqual([slotId]);
    const migrated = await port.read(slotId);
    expect(migrated?.contractVersion).toBe(8);
    expect(migrated?.state.campaign.metrics).toEqual({
      insight: 50,
      execution: 50,
      coordination: 50,
      integrity: 50,
    });
    expect(storage.getItem(legacyKey)).not.toBeNull();
    expect(storage.getItem(`${namespace}:world-save-v8:${slotId}`)).toBeNull();

    await port.write(migrated!);
    expect(storage.getItem(`${namespace}:world-save-v8:${slotId}`)).not.toBeNull();
    expect(storage.getItem(legacyKey)).not.toBeNull();
  });
});
