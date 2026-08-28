const OBSOLETE_SAVE_SUFFIXES = [
  'world-save-v3:',
  'world-save-v4:',
  'world-save-v5:',
  'world-save-v6:',
  'world-save-v7:',
  'save:',
  'cursor:',
] as const;

export function purgeObsoleteCampaignSaves(
  storage: Storage,
  saveNamespace: string,
  assertWritable: () => void,
): readonly string[] {
  const prefixes = OBSOLETE_SAVE_SUFFIXES.map((suffix) => `${saveNamespace}:${suffix}`);
  const obsoleteKeys: string[] = [];
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null && prefixes.some((prefix) => key.startsWith(prefix))) {
        obsoleteKeys.push(key);
      }
    }
  } catch (error) {
    throw new BrowserSaveError('storage_unavailable', 'Browser storage is unavailable', {
      cause: error,
    });
  }
  if (obsoleteKeys.length === 0) return [];
  assertWritable();
  try {
    obsoleteKeys.forEach((key) => storage.removeItem(key));
  } catch (error) {
    throw new BrowserSaveError('storage_unavailable', 'Browser storage is unavailable', {
      cause: error,
    });
  }
  return obsoleteKeys;
}
import { BrowserSaveError } from './browser-save-error';
