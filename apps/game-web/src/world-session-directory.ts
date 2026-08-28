import type { Act3WorldDirectorySlot } from './act3-world-session-types';
import type { GameWebResources } from './bootstrap';

export async function listWorldDirectorySlots(
  resources: GameWebResources | null,
): Promise<readonly Act3WorldDirectorySlot[]> {
  if (resources === null) throw new Error('Campaign WorldState v8 resources are unavailable');
  const worldSlots = await resources.worldController.listSlots();
  return worldSlots.map((slot) => ({ ...slot, kind: 'world-v8' as const }));
}

export async function refreshWorldDirectorySlots(
  resources: GameWebResources | null,
  onSuccess: (slots: readonly Act3WorldDirectorySlot[]) => void,
  onFailure: (error: unknown) => void,
): Promise<boolean> {
  if (resources === null) return false;
  try {
    onSuccess(await listWorldDirectorySlots(resources));
    return true;
  } catch (error) {
    onFailure(error);
    return false;
  }
}
