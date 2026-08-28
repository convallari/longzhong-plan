import type { Act3WorldDirectorySlot } from './act3-world-session-types';
import type { GameWebResources } from './bootstrap';

export async function listWorldDirectorySlots(
  resources: GameWebResources | null,
): Promise<readonly Act3WorldDirectorySlot[]> {
  if (resources === null) throw new Error('Campaign WorldState v7 resources are unavailable');
  const [worldSlots, oldWorldSlots, legacySlotIds] = await Promise.all([
    resources.worldController.listSlots(),
    resources.worldController.listIncompatibleSlots(),
    resources.legacySavePort.listSlots(),
  ]);
  return [
    ...worldSlots.map((slot) => ({ ...slot, kind: 'world-v7' as const })),
    ...oldWorldSlots.map((slotId) => ({ kind: 'old-world' as const, slotId })),
    ...legacySlotIds.map((slotId) => ({ kind: 'legacy' as const, slotId })),
  ];
}
