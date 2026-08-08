import {
  stableId,
  type Clock,
  type GameAction,
  type SavePort,
  type SaveSlotId,
} from '@longzhong/contracts';
import {
  buildGameActionForOption,
  createFirstSliceRuntime,
  type FirstSliceDispatchResult,
  type FirstSliceRuntimeOption,
  type FirstSliceRuntimeView,
  type FirstSliceSaveSlotSummary,
} from '@longzhong/game-runtime';

import { BrowserSaveError } from './storage/browser-save-error';

export type CommandIdFactory = () => string;

export class GameWebController {
  private readonly runtime;
  private retryAction: GameAction | null = null;

  constructor(
    savePort: SavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
  ) {
    this.runtime = createFirstSliceRuntime({ savePort, clock });
  }

  listSlots(): Promise<readonly FirstSliceSaveSlotSummary[]> {
    return this.runtime.listSlots();
  }

  startNew(slotId: SaveSlotId): Promise<FirstSliceRuntimeView> {
    this.discardPendingRetry();
    return this.runtime.startNew(slotId);
  }

  load(slotId: SaveSlotId): Promise<FirstSliceRuntimeView> {
    this.discardPendingRetry();
    return this.runtime.load(slotId);
  }

  deleteSlot(slotId: SaveSlotId): Promise<void> {
    return this.runtime.deleteSlot(slotId);
  }

  async dispatchOption(option: FirstSliceRuntimeOption): Promise<FirstSliceDispatchResult> {
    if (this.retryAction !== null) {
      throw new Error('Resolve the pending save retry before dispatching another action');
    }
    const action = buildGameActionForOption(option, this.commandId());
    try {
      return await this.runtime.dispatch(action);
    } catch (error) {
      if (
        error instanceof BrowserSaveError &&
        (error.code === 'quota' || error.code === 'storage_unavailable')
      ) {
        this.retryAction = action;
      }
      throw error;
    }
  }

  async retryPending(): Promise<FirstSliceDispatchResult> {
    const action = this.retryAction;
    if (action === null) throw new Error('There is no pending action to retry');
    const result = await this.runtime.dispatch(action);
    this.retryAction = null;
    return result;
  }

  hasPendingRetry(): boolean {
    return this.retryAction !== null;
  }

  discardPendingRetry(): void {
    this.retryAction = null;
  }
}

export function createBrowserCommandId(): string {
  return stableId.command(`command.game-web.${crypto.randomUUID()}`);
}

export function createBrowserSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.first-slice.${nowMs.toString(36)}`);
}
