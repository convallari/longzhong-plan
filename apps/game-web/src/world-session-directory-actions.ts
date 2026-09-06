import type { SaveSlotId } from '@longzhong/contracts';

import type { GameWebResources } from './bootstrap';
import type { Act3WorldDeleteTarget, Act3WorldSessionSnapshot } from './act3-world-session-types';

export async function returnToWorldDirectory(input: {
  readonly resources: GameWebResources;
  readonly hasLoadedWorld: boolean;
  readonly pause: () => Promise<boolean>;
  readonly resetActivity: () => void;
  readonly refreshSlots: () => Promise<boolean>;
  readonly setHasLoadedWorldFalse: () => void;
  readonly update: (change: Partial<Act3WorldSessionSnapshot>) => void;
}): Promise<boolean> {
  if (input.hasLoadedWorld && !(await input.pause())) return false;
  input.resetActivity();
  if (!(await input.refreshSlots())) return false;
  input.setHasLoadedWorldFalse();
  input.update({ phase: 'directory', activeSlotId: null, view: null, busy: false, message: null });
  return true;
}

export async function deleteWorldSlot(input: {
  readonly resources: GameWebResources;
  readonly target: Act3WorldDeleteTarget;
  readonly activeSlotId: SaveSlotId | null;
  readonly busy: boolean;
  readonly update: (change: Partial<Act3WorldSessionSnapshot>) => void;
  readonly updateFailure: (error: unknown, change: Partial<Act3WorldSessionSnapshot>) => void;
  readonly listSlots: () => Promise<readonly Act3WorldSessionSnapshot['slots'][number][]>;
}): Promise<boolean> {
  if (input.busy) return false;
  if (input.target.slotId === input.activeSlotId) {
    input.update({ message: '当前亲历正停在这一页。请先返回开篇首页，再删除这卷记录。' });
    return false;
  }
  input.update({ busy: true, message: null });
  try {
    await input.resources.worldController.deleteSlot(input.target.slotId);
    input.update({ slots: await input.listSlots(), busy: false });
    return true;
  } catch (error) {
    input.updateFailure(error, { busy: false });
    return false;
  }
}
