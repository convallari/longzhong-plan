import { describe, expect, it } from 'vitest';

import { BrowserSaveError } from '../../apps/game-web/src/storage/browser-save-error';
import { purgeObsoleteCampaignSaves } from '../../apps/game-web/src/storage/purge-obsolete-campaign-saves';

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

describe('obsolete campaign save purge', () => {
  it('removes pre-v8 and fixed-flow records while preserving v8 and unrelated data', () => {
    const storage = new MemoryStorage();
    const namespace = 'longzhong:development:game-web';
    const obsoleteKeys = [
      `${namespace}:world-save-v3:slot.3`,
      `${namespace}:world-save-v4:slot.4`,
      `${namespace}:world-save-v5:slot.5`,
      `${namespace}:world-save-v6:slot.6`,
      `${namespace}:world-save-v7:slot.7`,
      `${namespace}:save:slot.fixed`,
      `${namespace}:cursor:slot.fixed`,
    ];
    for (const key of obsoleteKeys) storage.setItem(key, 'old');
    const currentKey = `${namespace}:world-save-v8:slot.current`;
    const unrelatedKey = 'another-game:world-save-v7:slot.other';
    const otherEnvironmentKey = 'longzhong:production:game-web:world-save-v7:slot.other';
    const uiSettingsKey = `${namespace}:audio-settings`;
    storage.setItem(currentKey, 'current');
    storage.setItem(unrelatedKey, 'unrelated');
    storage.setItem(otherEnvironmentKey, 'other environment');
    storage.setItem(uiSettingsKey, 'settings');
    let assertions = 0;

    const removed = purgeObsoleteCampaignSaves(storage, namespace, () => {
      assertions += 1;
    });

    expect(removed).toEqual(obsoleteKeys);
    expect(assertions).toBe(1);
    expect(obsoleteKeys.every((key) => storage.getItem(key) === null)).toBe(true);
    expect(storage.getItem(currentKey)).toBe('current');
    expect(storage.getItem(unrelatedKey)).toBe('unrelated');
    expect(storage.getItem(otherEnvironmentKey)).toBe('other environment');
    expect(storage.getItem(uiSettingsKey)).toBe('settings');
  });

  it('is idempotent and does not require write authority when nothing is obsolete', () => {
    const storage = new MemoryStorage();
    storage.setItem('longzhong:preview:game-web:world-save-v8:slot.current', 'current');

    expect(
      purgeObsoleteCampaignSaves(storage, 'longzhong:preview:game-web', () => {
        throw new Error('write authority should not be requested');
      }),
    ).toEqual([]);
  });

  it('exposes storage failures without pretending cleanup succeeded', () => {
    const storage = new MemoryStorage();
    storage.setItem('longzhong:preview:game-web:world-save-v7:slot.old', 'old');
    storage.removeItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };

    expect(() =>
      purgeObsoleteCampaignSaves(storage, 'longzhong:preview:game-web', () => undefined),
    ).toThrowError(BrowserSaveError);
    expect(storage.getItem('longzhong:preview:game-web:world-save-v7:slot.old')).toBe('old');
  });
});
