import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type {
  FirstSliceAiExpression,
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
  FirstSliceSaveSlotSummary,
} from '@longzhong/game-runtime';

import { bootstrapGameWeb, type GameWebResources } from './bootstrap';
import type { GameWebBootstrapResult } from './bootstrap';
import { createBrowserSlotId, type GeneratedExpression, type PreparedIntent } from './controller';
import { browserSaveMessage } from './storage/browser-save-error';

export type GameWebPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export type GameWebAiInteraction =
  | { readonly kind: 'idle' }
  | { readonly kind: 'classifying'; readonly statusText: string }
  | {
      readonly kind: 'candidate';
      readonly confirmationText: string;
      readonly source: 'fixed' | 'classified';
    }
  | { readonly kind: 'saving'; readonly confirmationText: string }
  | {
      readonly kind: 'expressing';
      readonly confirmationText: string;
      readonly speakerName: string;
      readonly statusText: string;
    }
  | {
      readonly kind: 'complete';
      readonly confirmationText: string;
      readonly speakerName: string;
      readonly text: string;
      readonly source: 'generated' | 'fixed';
      readonly notice: string | null;
    }
  | { readonly kind: 'classification_failed'; readonly message: string };

export interface GameWebSessionSnapshot {
  readonly phase: GameWebPhase;
  readonly slots: readonly FirstSliceSaveSlotSummary[];
  readonly view: FirstSliceRuntimeView | null;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
  readonly aiCapability: 'available' | 'disabled';
  readonly aiInteraction: GameWebAiInteraction;
}

const INITIAL_SNAPSHOT: GameWebSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  message: null,
  retryAvailable: false,
  aiCapability: 'disabled',
  aiInteraction: { kind: 'idle' },
};

function safeErrorMessage(error: unknown): string {
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError) return '这个存档与当前内容版本不兼容。';
  return '操作没有完成，当前画面和存档均未改变。请重试或安全返回目录。';
}

type BootstrapGameWeb = (
  target: Window,
  onExternalChange: () => void,
) => Promise<GameWebBootstrapResult>;

export class GameWebSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: GameWebSessionSnapshot = INITIAL_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiGeneration = 0;
  private aiAbort: AbortController | null = null;
  private pendingIntent: PreparedIntent | null = null;

  constructor(
    private readonly target: Window,
    private readonly bootstrap: BootstrapGameWeb = bootstrapGameWeb,
  ) {}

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

  private stopAi(): void {
    this.aiGeneration += 1;
    this.aiAbort?.abort();
    this.aiAbort = null;
  }

  private resetAi(): void {
    this.stopAi();
    this.pendingIntent = null;
    this.update({ aiInteraction: { kind: 'idle' } });
  }

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.update({ phase: 'booting', message: null, busy: false });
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
        this.blockForLock(result.status);
        return;
      }
      this.resources = result.resources;
      const slots = await result.resources.controller.listSlots();
      this.update({
        phase: 'directory',
        slots,
        retryAvailable: false,
        aiCapability: result.resources.config.ai.mode === 'disabled' ? 'disabled' : 'available',
        aiInteraction: { kind: 'idle' },
      });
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
    this.resetAi();
    this.update({
      phase: 'blocked',
      message: '存档已在其他窗口发生变化。为避免覆盖，请重新载入本页。',
    });
  }

  readonly startNew = async (): Promise<void> => {
    this.resetAi();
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
    this.resetAi();
    const bundle = this.begin();
    if (bundle === null) return;
    try {
      const view = await bundle.controller.load(slotId);
      this.update({ phase: 'playing', view, busy: false, retryAvailable: false });
    } catch (error) {
      this.fail(error);
    }
  };

  readonly selectOption = async (option: FirstSliceRuntimeOption): Promise<boolean> => {
    if (option.kind === 'intent') return this.prepareFixedIntent(option);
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

  private prepareFixedIntent(option: FirstSliceRuntimeOption): boolean {
    if (this.resources === null || this.snapshot.busy) return false;
    this.stopAi();
    try {
      this.pendingIntent = this.resources.controller.prepareFixedIntent(option);
      this.update({
        message: null,
        aiInteraction: {
          kind: 'candidate',
          confirmationText: this.pendingIntent.confirmationText,
          source: 'fixed',
        },
      });
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  }

  readonly classifyDraft = async (playerText: string): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null) return false;
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 6_000);
    this.update({ aiInteraction: { kind: 'classifying', statusText: '正在理解这句话…' } });
    try {
      const candidate = await bundle.controller.classifyDraft(playerText, abort.signal);
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return false;
      this.aiAbort = null;
      this.update({ busy: false });
      if (candidate === null) {
        this.pendingIntent = null;
        this.update({
          aiInteraction: {
            kind: 'classification_failed',
            message: '没有把这句话可靠地归入四种意思。草稿仍在，可以修改或直接选择固定意思。',
          },
        });
        return false;
      }
      this.pendingIntent = candidate;
      this.update({
        aiInteraction: {
          kind: 'candidate',
          confirmationText: candidate.confirmationText,
          source: 'classified',
        },
      });
      return true;
    } catch {
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return false;
      this.aiAbort = null;
      this.update({
        busy: false,
        aiInteraction: {
          kind: 'classification_failed',
          message: '这次没有得到可靠的理解结果。草稿仍在，请重试或选择固定意思。',
        },
      });
      return false;
    }
  };

  readonly confirmIntent = async (): Promise<boolean> => {
    const bundle = this.begin();
    const intent = this.pendingIntent;
    if (bundle === null || intent === null) return false;
    this.update({
      aiInteraction: { kind: 'saving', confirmationText: intent.confirmationText },
    });
    try {
      const result = await bundle.controller.dispatchPreparedIntent(intent);
      this.update({ view: result.view, busy: false, retryAvailable: false });
      if (result.aiExpression === null) {
        this.pendingIntent = null;
        this.update({ aiInteraction: { kind: 'idle' } });
        return true;
      }
      void this.startExpression(bundle, intent, result.aiExpression);
      return true;
    } catch (error) {
      this.update({
        busy: false,
        retryAvailable: bundle.controller.hasPendingRetry(),
        message: safeErrorMessage(error),
        aiInteraction: {
          kind: 'candidate',
          confirmationText: intent.confirmationText,
          source: intent.source,
        },
      });
      return false;
    }
  };

  private fixedExpression(confirmationText: string, notice: string | null): GameWebAiInteraction {
    const view = this.snapshot.view;
    const line = view?.recentFeedbackLines.find((candidate) => candidate.speakerId === 'zhang-fei');
    return {
      kind: 'complete',
      confirmationText,
      speakerName: line?.speakerName ?? view?.page.character?.displayName ?? '张飞',
      text: line?.text ?? '张飞听完你的话，示意先把门首的事做稳。',
      source: 'fixed',
      notice,
    };
  }

  private async startExpression(
    bundle: GameWebResources,
    intent: PreparedIntent,
    expression: FirstSliceAiExpression,
  ): Promise<void> {
    const speakerName = this.snapshot.view?.page.character?.displayName ?? '张飞';
    if (this.snapshot.aiCapability === 'disabled') {
      this.pendingIntent = null;
      this.update({
        aiInteraction: this.fixedExpression(
          intent.confirmationText,
          '当前未启用实时AI，已使用同一语义的固定回应。',
        ),
      });
      return;
    }
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 8_000);
    this.update({
      aiInteraction: {
        kind: 'expressing',
        confirmationText: intent.confirmationText,
        speakerName,
        statusText: '行动已经保存，正在等待张飞回应…',
      },
    });
    try {
      const result = await bundle.controller.generateExpression(
        expression,
        speakerName,
        intent.playerText,
        abort.signal,
      );
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return;
      this.aiAbort = null;
      this.pendingIntent = null;
      this.update({
        aiInteraction: this.generatedInteraction(intent, result, bundle.config.ai.mode),
      });
    } catch {
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return;
      this.aiAbort = null;
      this.pendingIntent = null;
      this.update({
        aiInteraction: this.fixedExpression(
          intent.confirmationText,
          '实时回应没有完成，领域结果不受影响；已改用固定回应。',
        ),
      });
    }
  }

  private generatedInteraction(
    intent: PreparedIntent,
    result: GeneratedExpression,
    mode: GameWebResources['config']['ai']['mode'],
  ): GameWebAiInteraction {
    return {
      kind: 'complete',
      confirmationText: intent.confirmationText,
      speakerName: result.speakerName,
      text: result.text,
      source: 'generated',
      notice:
        mode === 'mock'
          ? '当前为离线演示生成，用于验证交互流程；规则结果已经由本地存档确定。'
          : '本句由实时AI根据已确认意思生成；规则结果已经由本地存档确定。',
    };
  }

  readonly cancelAi = (): void => {
    const interaction = this.snapshot.aiInteraction;
    this.stopAi();
    if (this.snapshot.retryAvailable) this.resources?.controller.discardPendingRetry();
    if (interaction.kind === 'expressing') {
      this.pendingIntent = null;
      this.update({
        busy: false,
        aiInteraction: this.fixedExpression(
          interaction.confirmationText,
          '已取消等待，使用同一语义的固定回应。',
        ),
      });
      return;
    }
    this.pendingIntent = null;
    this.update({
      busy: false,
      message: null,
      retryAvailable: false,
      aiInteraction: { kind: 'idle' },
    });
  };

  readonly acknowledgeAi = (): void => {
    this.pendingIntent = null;
    this.update({ aiInteraction: { kind: 'idle' } });
  };

  readonly retry = async (): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null || !this.snapshot.retryAvailable) return false;
    try {
      const result = await bundle.controller.retryPending();
      this.update({ view: result.view, busy: false, retryAvailable: false });
      if (result.aiExpression !== null && this.pendingIntent !== null) {
        void this.startExpression(bundle, this.pendingIntent, result.aiExpression);
      }
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly returnToDirectory = async (): Promise<boolean> => {
    this.resetAi();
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
    this.resetAi();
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
    this.stopAi();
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
    selectOption: model.selectOption,
    classifyDraft: model.classifyDraft,
    confirmIntent: model.confirmIntent,
    cancelAi: model.cancelAi,
    acknowledgeAi: model.acknowledgeAi,
    retry: model.retry,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
  };
}
