import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import {
  INITIAL_ACT3_WORLD_SESSION_SNAPSHOT,
  type Act3WorldSessionSnapshot,
} from './act3-world-session-types';
import { bootstrapGameWeb, type GameWebBootstrapResult, type GameWebResources } from './bootstrap';
import { createBrowserWorldSlotId } from './controller';
import { AiGatewayRequestError } from './ai/http-world-ai-port';
import { browserSaveMessage } from './storage/browser-save-error';

type BootstrapGameWeb = (
  target: Window,
  onExternalChange: () => void,
) => Promise<GameWebBootstrapResult>;

type PresentationPause = (durationMs: number) => Promise<void>;
const EVENT_PRESENTATION_PAUSE_MS = 520;
const BEAT_REVEAL_PAUSE_MS = 360;

function safeWorldErrorMessage(error: unknown): string {
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError)
    return '这份记录不能安全迁移到世界状态 v6。你可以保留或删除这份旧试玩记录。';
  if (
    error instanceof TypeError &&
    /(?:Failed to fetch|NetworkError|Load failed|fetch failed)/iu.test(error.message)
  ) {
    return '当前无法连接现场回应服务；请检查网络或服务是否仍在运行。';
  }
  if (error instanceof AiGatewayRequestError) {
    if (error.code === 'provider_timeout' || error.code === 'request_timeout') {
      return '这次等待回应超时了；可以直接重试，系统不会重复已经发生的内容。';
    }
    if (error.code === 'provider_rate_limited') {
      return '当前请求较多；请稍等片刻再重试。';
    }
    if (error.code === 'provider_access_denied') {
      return '现场回应服务还没有正确连接；请检查服务配置后再试。';
    }
    if (error.code === 'invalid_provider_response') {
      return '这次生成的回应不完整，系统没有把它写进剧情。';
    }
    if (error.code === 'provider_unavailable' || error.status >= 500) {
      return '现场回应服务暂时不可用；请稍后重试，若持续出现再检查网络或服务。';
    }
  }
  if (error instanceof Error) {
    if (
      error.message.includes('without a followup') ||
      error.message.includes('followup capacity') ||
      error.message.includes('cannot request this followup')
    ) {
      return '人物提出了需要当场回答的问题，但这次回应没有把回答顺序交代完整。已发生的内容都在；可以重新尝试这一步。';
    }
    if (error.message.includes('action is not allowed')) {
      return '这次回应试图做当前人物或当前现场不允许的事。';
    }
    if (error.message.includes('hard action outcome')) {
      return '这次回应只停在询问、等待或打算，没有明确写出本轮已经发生的可见结果。';
    }
    if (error.message.includes('unavailable character')) {
      return '这次回应让不在现场的人物参与了事件。';
    }
    if (
      error.message.includes('continuity') ||
      error.message.includes('effect that was not allowed')
    ) {
      return '这次回应额外写入了当前对话没有真正形成的人物决定、约定或认知变化。';
    }
  }
  return '现场处理遇到了意外问题。你的原话和已经发生的内容都已保留；可以重新尝试这一步。';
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
    private readonly presentationPause: PresentationPause = (durationMs) =>
      new Promise((resolve) => target.setTimeout(resolve, durationMs)),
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
    if (resources === null) throw new Error('WorldState v6 controller is unavailable');
    return resources.worldController;
  }

  private readonly presentProgress = async (
    view: NonNullable<Act3WorldSessionSnapshot['view']>,
  ) => {
    const previousRevision = this.snapshot.view?.revision ?? view.revision;
    const acceptedEvent = view.events.at(-1);
    const revealsBeats = view.revision > previousRevision && (acceptedEvent?.beats.length ?? 0) > 1;
    this.update({
      view,
      busy: true,
      busyStage: view.interactionStage === 'awaiting_reactions' ? 'reacting' : 'advancing',
      concealedBeats: revealsBeats ? { eventId: acceptedEvent!.eventId, fromIndex: 1 } : null,
    });
    if (view.revision > previousRevision) {
      if (revealsBeats && acceptedEvent !== undefined) {
        for (let index = 1; index < acceptedEvent.beats.length; index += 1) {
          await this.presentationPause(BEAT_REVEAL_PAUSE_MS);
          this.update({
            concealedBeats:
              index + 1 < acceptedEvent.beats.length
                ? { eventId: acceptedEvent.eventId, fromIndex: index + 1 }
                : null,
          });
        }
      }
      await this.presentationPause(EVENT_PRESENTATION_PAUSE_MS);
    }
  };

  private async directorySlots(resources = this.resources) {
    if (resources === null) throw new Error('WorldState v6 resources are unavailable');
    const [worldSlots, legacySlotIds] = await Promise.all([
      resources.worldController.listSlots(),
      resources.legacySavePort.listSlots(),
    ]);
    return [
      ...worldSlots.map((slot) => ({ ...slot, kind: 'world-v6' as const })),
      ...legacySlotIds.map((slotId) => ({ kind: 'legacy' as const, slotId })),
    ];
  }

  private stopEvolution(): void {
    this.aiAbort?.abort();
    this.aiAbort = null;
  }

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.stopEvolution();
    this.update({ phase: 'booting', busy: false, busyStage: null, message: null });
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
      const slots = await this.directorySlots(result.resources);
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
      this.update({ phase: 'playing', view, busy: true, busyStage: 'advancing' });
      const abort = new AbortController();
      this.aiAbort = abort;
      const result = await this.controller().continueScene(this.presentProgress, abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.update({ view, busy: false, busyStage: null, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly load = async (slotId: SaveSlotId): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    if (this.resources.config.ai.mode !== 'live') {
      this.update({ message: LIVE_AI_REQUIRED_MESSAGE });
      return false;
    }
    this.update({ busy: true, busyStage: 'arbitrating', message: null });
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

  readonly submit = async (playerText: string, onPlayerRecorded?: () => void): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy || this.snapshot.view?.paused) return false;
    const text = playerText.trim();
    if (text.length === 0) return false;
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const step = await this.controller().recordPlayerInput(text);
      this.update({ view: step.view, busy: true, busyStage: 'arbitrating' });
      onPlayerRecorded?.();
      const view = await this.controller().runInteraction(
        step.arbitrationRequest,
        this.presentProgress,
        abort.signal,
      );
      this.aiAbort = null;
      this.update({ view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.update({ view, busy: false, busyStage: null, message: safeWorldErrorMessage(error) });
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
    this.update({ busy: true, busyStage: 'advancing', message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().tick(elapsedMs, this.presentProgress, abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.controller().snapshot();
      this.update({ view, busy: false, busyStage: null, message: safeWorldErrorMessage(error) });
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
    this.update({ busy: true, busyStage: 'advancing', message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().continueScene(this.presentProgress, abort.signal);
      this.aiAbort = null;
      this.update({ view: result.view, busy: false, busyStage: null });
      return result.evolved;
    } catch (error) {
      this.aiAbort = null;
      this.update({
        view: this.controller().snapshot(),
        busy: false,
        busyStage: null,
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
      this.update({ view, busy: false, busyStage: null, message: null });
      return true;
    } catch (error) {
      this.update({ busy: false, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly resume = async (): Promise<boolean> => {
    if (this.resources === null || !this.hasLoadedWorld || this.snapshot.busy) return false;
    try {
      const resumed = await this.controller().resume();
      if (resumed.interactionStage === null) {
        this.update({ view: resumed, message: null });
        return true;
      }
      this.update({ view: resumed, busy: true, busyStage: 'reacting', message: null });
      const abort = new AbortController();
      this.aiAbort = abort;
      const view = await this.controller().retryEvolution(this.presentProgress, abort.signal);
      this.aiAbort = null;
      this.update({ view, busy: false, busyStage: null, message: null });
      return true;
    } catch (error) {
      this.aiAbort = null;
      this.update({ busy: false, busyStage: null, message: safeWorldErrorMessage(error) });
      return false;
    }
  };

  readonly retryEvolution = async (): Promise<boolean> => {
    if (
      this.resources === null ||
      !this.hasLoadedWorld ||
      this.snapshot.busy ||
      (this.snapshot.view?.pauseReason !== 'ai_failure' &&
        this.snapshot.view?.interactionStage === null)
    ) {
      return false;
    }
    this.update({ busy: true, busyStage: 'reacting', message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      if (this.snapshot.view?.paused) await this.controller().resume();
      const view = await this.controller().retryEvolution(this.presentProgress, abort.signal);
      this.aiAbort = null;
      this.update({ view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      this.aiAbort = null;
      this.update({
        view: this.controller().snapshot(),
        busy: false,
        busyStage: null,
        message: safeWorldErrorMessage(error),
      });
      return false;
    }
  };

  readonly returnToDirectory = async (): Promise<boolean> => {
    if (this.resources === null) return false;
    if (this.hasLoadedWorld) await this.pause();
    try {
      const slots = await this.directorySlots();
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
      if (selected?.kind === 'legacy') await this.resources.legacySavePort.delete(slotId);
      else await this.controller().deleteSlot(slotId);
      const slots = await this.directorySlots();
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
      if (this.hasLoadedWorld) {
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
