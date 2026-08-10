import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import {
  INITIAL_ACT3_WORLD_SESSION_SNAPSHOT,
  type Act3WorldSessionSnapshot,
} from './act3-world-session-types';
import { bootstrapGameWeb, type GameWebBootstrapResult, type GameWebResources } from './bootstrap';
import { createBrowserWorldSlotId } from './controller';
import { browserSaveMessage } from './storage/browser-save-error';

type BootstrapGameWeb = (
  target: Window,
  onExternalChange: () => void,
) => Promise<GameWebBootstrapResult>;

function safeWorldErrorMessage(error: unknown): string {
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError)
    return '这份记录不属于世界状态 v3，不能载入。你可以删除旧试玩记录。';
  return '世界推演没有通过校验，已停在最后一个有效现场。请重试或返回目录。';
}

const LIVE_AI_REQUIRED_MESSAGE =
  '第三幕世界模拟必须连接真实 AI 网关。当前不会用模板剧情代替，也不会创建或载入世界记录。';

export class Act3WorldSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: Act3WorldSessionSnapshot = INITIAL_ACT3_WORLD_SESSION_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiAbort: AbortController | null = null;
  private hasLoadedWorld = false;

  constructor(
    private readonly target: Window,
    private readonly bootstrap: BootstrapGameWeb = bootstrapGameWeb,
  ) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): Act3WorldSessionSnapshot => this.snapshot;

  private update(change: Partial<Act3WorldSessionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private controller(resources = this.resources) {
    const controller = resources?.worldController;
    if (controller === undefined) throw new Error('WorldState v3 controller is unavailable');
    return controller;
  }

  private stopEvolution(): void {
    this.aiAbort?.abort();
    this.aiAbort = null;
  }

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.stopEvolution();
    this.update({ phase: 'booting', busy: false, message: null });
    const previous = this.resources;
    this.resources = null;
    if (previous !== null) await previous.close();
    try {
      const result = await this.bootstrap(this.target, () => this.externalChange());
      if (generation !== this.generation) {
        if (result.status === 'ready') await result.resources.close();
        return;
      }
      if (result.status !== 'ready') {
        this.update({
          phase: 'blocked',
          message:
            result.status === 'busy'
              ? '另一个《隆中对》窗口正在游玩。关闭它后即可继续。'
              : '当前浏览器不能安全保存这段进度。',
        });
        return;
      }
      this.resources = result.resources;
      const [worldSlots, legacySlots] = await Promise.all([
        this.controller(result.resources).listSlots(),
        result.resources.controller.listSlots(),
      ]);
      const slots = [
        ...worldSlots.map((slot) => ({ ...slot, kind: 'world-v3' as const })),
        ...legacySlots.map((slot) => ({
          kind: 'legacy' as const,
          slotId: slot.slotId,
          legacyStatus: slot.status,
        })),
      ];
      this.update({
        phase: 'directory',
        slots,
        view: null,
        busy: false,
        message: result.resources.config.ai.mode === 'live' ? null : LIVE_AI_REQUIRED_MESSAGE,
        aiMode: result.resources.config.ai.mode,
      });
    } catch (error) {
      this.update({ phase: 'blocked', busy: false, message: safeWorldErrorMessage(error) });
    }
  };

  private externalChange(): void {
    this.stopEvolution();
    this.update({
      phase: 'blocked',
      busy: false,
      message: '进度已在其他窗口变化。世界已停止，请重新载入本页。',
    });
  }

  readonly startNew = async (): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    if (this.resources.config.ai.mode !== 'live') {
      this.update({ message: LIVE_AI_REQUIRED_MESSAGE });
      return false;
    }
    this.update({ busy: true, message: null });
    try {
      const view = await this.controller().startNew(createBrowserWorldSlotId(Date.now()));
      this.hasLoadedWorld = true;
      this.update({ phase: 'playing', view, busy: true });
      const abort = new AbortController();
      this.aiAbort = abort;
      const result = await this.controller().continueScene(abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.update({ view, busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly load = async (slotId: SaveSlotId): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    if (this.resources.config.ai.mode !== 'live') {
      this.update({ message: LIVE_AI_REQUIRED_MESSAGE });
      return false;
    }
    this.update({ busy: true, message: null });
    try {
      const view = await this.controller().load(slotId);
      this.hasLoadedWorld = true;
      this.update({ phase: 'playing', view, busy: false });
      return true;
    } catch (error) {
      this.update({ busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly submit = async (playerText: string): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy || this.snapshot.view?.paused) return false;
    const text = playerText.trim();
    if (text.length === 0) return false;
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().submitPlayerInput(text, abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.update({ view, busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly tick = async (elapsedMs = 1_000): Promise<boolean> => {
    if (
      this.resources === null ||
      this.snapshot.phase !== 'playing' ||
      this.snapshot.busy ||
      this.snapshot.view?.paused
    ) {
      return false;
    }
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().tick(elapsedMs, abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.controller().snapshot();
      this.update({ view, busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly continueScene = async (): Promise<boolean> => {
    if (
      this.resources === null ||
      this.snapshot.phase !== 'playing' ||
      this.snapshot.busy ||
      this.snapshot.view?.paused ||
      this.snapshot.view?.completed
    ) {
      return false;
    }
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().continueScene(abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false });
      return result.evolved;
    } catch (error) {
      this.aiAbort = null;
      this.update({
        view: this.controller().snapshot(),
        busy: false,
        message: safeWorldErrorMessage(error),
      });
      return false;
    }
  };

  readonly pause = async (): Promise<boolean> => {
    if (this.resources === null || !this.hasLoadedWorld) return false;
    this.stopEvolution();
    try {
      const view = await this.controller().pause();
      this.update({ view, busy: false, message: null });
      return true;
    } catch (error) {
      this.update({ busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly resume = async (): Promise<boolean> => {
    if (this.resources === null || !this.hasLoadedWorld || this.snapshot.busy) return false;
    try {
      const view = await this.controller().resume();
      this.update({ view, message: null });
      return true;
    } catch (error) {
      this.update({ message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly retryEvolution = async (): Promise<boolean> => {
    if (
      this.resources === null ||
      !this.hasLoadedWorld ||
      this.snapshot.busy ||
      this.snapshot.view?.pauseReason !== 'ai_failure'
    ) {
      return false;
    }
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const view = await this.controller().retryEvolution(abort.signal);
      this.aiAbort = null;
      this.update({ view, busy: false });
      return true;
    } catch (error) {
      this.aiAbort = null;
      this.update({
        view: this.controller().snapshot(),
        busy: false,
        message: safeWorldErrorMessage(error),
      });
      return false;
    }
  };

  readonly returnToDirectory = async (): Promise<boolean> => {
    if (this.resources === null) return false;
    if (this.hasLoadedWorld) await this.pause();
    try {
      const [worldSlots, legacySlots] = await Promise.all([
        this.controller().listSlots(),
        this.resources.controller.listSlots(),
      ]);
      const slots = [
        ...worldSlots.map((slot) => ({ ...slot, kind: 'world-v3' as const })),
        ...legacySlots.map((slot) => ({
          kind: 'legacy' as const,
          slotId: slot.slotId,
          legacyStatus: slot.status,
        })),
      ];
      this.hasLoadedWorld = false;
      this.update({ phase: 'directory', slots, view: null, busy: false, message: null });
      return true;
    } catch (error) {
      this.update({ busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly deleteSlot = async (slotId: SaveSlotId): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, message: null });
    try {
      const selected = this.snapshot.slots.find((slot) => slot.slotId === slotId);
      if (selected?.kind === 'legacy') await this.resources.controller.deleteSlot(slotId);
      else await this.controller().deleteSlot(slotId);
      const [worldSlots, legacySlots] = await Promise.all([
        this.controller().listSlots(),
        this.resources.controller.listSlots(),
      ]);
      const slots = [
        ...worldSlots.map((slot) => ({ ...slot, kind: 'world-v3' as const })),
        ...legacySlots.map((slot) => ({
          kind: 'legacy' as const,
          slotId: slot.slotId,
          legacyStatus: slot.status,
        })),
      ];
      this.update({ slots, busy: false });
      return true;
    } catch (error) {
      this.update({ busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly close = async (): Promise<void> => {
    this.stopEvolution();
    this.generation += 1;
    const current = this.resources;
    this.resources = null;
    if (current !== null) {
      if (this.hasLoadedWorld && current.worldController !== undefined) {
        await current.worldController.pause().catch(() => undefined);
      }
      await current.close();
    }
    this.hasLoadedWorld = false;
  };
}

export function useAct3WorldSession(target: Window) {
  const modelRef = useRef<Act3WorldSessionModel | null>(null);
  modelRef.current ??= new Act3WorldSessionModel(target);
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
    submit: model.submit,
    tick: model.tick,
    continueScene: model.continueScene,
    pause: model.pause,
    resume: model.resume,
    retryEvolution: model.retryEvolution,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
  };
}
