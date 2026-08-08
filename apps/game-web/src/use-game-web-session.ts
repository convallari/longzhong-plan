import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type {
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
  FirstSliceSaveSlotSummary,
} from '@longzhong/game-runtime';

import { bootstrapGameWeb, type GameWebResources } from './bootstrap';
import { createBrowserSlotId } from './controller';
import { browserSaveMessage } from './storage/browser-save-error';

export type GameWebPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export interface GameWebSessionSnapshot {
  readonly phase: GameWebPhase;
  readonly slots: readonly FirstSliceSaveSlotSummary[];
  readonly view: FirstSliceRuntimeView | null;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
}

const INITIAL_SNAPSHOT: GameWebSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  message: null,
  retryAvailable: false,
};

function safeErrorMessage(error: unknown): string {
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError) return '这个存档与当前内容版本不兼容。';
  return '操作没有完成，当前画面和存档均未改变。请重试或安全返回目录。';
}

class GameWebSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: GameWebSessionSnapshot = INITIAL_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;

  constructor(private readonly target: Window) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): GameWebSessionSnapshot => this.snapshot;

  private update(change: Partial<GameWebSessionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private begin(): GameWebResources | null {
    if (this.resources === null || this.snapshot.busy) return null;
    this.update({ busy: true, message: null });
    return this.resources;
  }

  private fail(error: unknown): void {
    this.update({ busy: false, message: safeErrorMessage(error) });
  }

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.update({ phase: 'booting', message: null, busy: false });
    const previous = this.resources;
    this.resources = null;
    if (previous !== null) await previous.close();
    try {
      const result = await bootstrapGameWeb(this.target, () => this.externalChange());
      if (generation !== this.generation) {
        if (result.status === 'ready') await result.resources.close();
        return;
      }
      if (result.status !== 'ready') {
        this.blockForLock(result.status);
        return;
      }
      this.resources = result.resources;
      const slots = await result.resources.controller.listSlots();
      this.update({ phase: 'directory', slots, retryAvailable: false });
    } catch (error) {
      this.update({ phase: 'blocked', message: safeErrorMessage(error) });
    }
  };

  private blockForLock(status: 'busy' | 'unsupported'): void {
    this.update({
      phase: 'blocked',
      message:
        status === 'busy'
          ? '另一个《隆中对》窗口正在游玩。关闭它后即可在这里继续。'
          : '当前浏览器不支持安全的单窗口存档锁，已停止写入。',
    });
  }

  private externalChange(): void {
    this.update({
      phase: 'blocked',
      message: '存档已在其他窗口发生变化。为避免覆盖，请重新载入本页。',
    });
  }

  readonly startNew = async (): Promise<void> => {
    const bundle = this.begin();
    if (bundle === null) return;
    try {
      const view = await bundle.controller.startNew(createBrowserSlotId(Date.now()));
      this.update({ phase: 'playing', view, busy: false, retryAvailable: false });
    } catch (error) {
      this.fail(error);
    }
  };

  readonly load = async (slotId: SaveSlotId): Promise<void> => {
    const bundle = this.begin();
    if (bundle === null) return;
    try {
      const view = await bundle.controller.load(slotId);
      this.update({ phase: 'playing', view, busy: false, retryAvailable: false });
    } catch (error) {
      this.fail(error);
    }
  };

  readonly dispatch = async (option: FirstSliceRuntimeOption): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null) return false;
    try {
      const result = await bundle.controller.dispatchOption(option);
      this.update({ view: result.view, busy: false, retryAvailable: false });
      return result.status !== 'rejected';
    } catch (error) {
      this.update({
        busy: false,
        retryAvailable: bundle.controller.hasPendingRetry(),
        message: safeErrorMessage(error),
      });
      return false;
    }
  };

  readonly retry = async (): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null || !this.snapshot.retryAvailable) return false;
    try {
      const result = await bundle.controller.retryPending();
      this.update({ view: result.view, busy: false, retryAvailable: false });
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly returnToDirectory = async (): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null) return false;
    try {
      const slots = await bundle.controller.listSlots();
      bundle.controller.discardPendingRetry();
      this.update({
        phase: 'directory',
        slots,
        view: null,
        busy: false,
        message: null,
        retryAvailable: false,
      });
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly deleteSlot = async (slotId: SaveSlotId): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null) return false;
    try {
      await bundle.controller.deleteSlot(slotId);
      const slots = await bundle.controller.listSlots();
      this.update({ slots, busy: false });
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly close = async (): Promise<void> => {
    this.generation += 1;
    const current = this.resources;
    this.resources = null;
    if (current !== null) await current.close();
  };
}

export function useGameWebSession(target: Window) {
  const modelRef = useRef<GameWebSessionModel | null>(null);
  modelRef.current ??= new GameWebSessionModel(target);
  const model = modelRef.current;
  const snapshot = useSyncExternalStore(model.subscribe, model.getSnapshot);
  useEffect(() => {
    void model.boot();
    return () => void model.close();
  }, [model]);
  return {
    ...snapshot,
    boot: model.boot,
    startNew: model.startNew,
    load: model.load,
    dispatch: model.dispatch,
    retry: model.retry,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
  };
}
