import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type { FirstSliceAiExpression, FirstSliceRuntimeOption } from '@longzhong/game-runtime';

import { bootstrapGameWeb, type GameWebResources } from './bootstrap';
import type { GameWebBootstrapResult } from './bootstrap';
import {
  createBrowserSlotId,
  type GeneratedExpression,
  type PreparedInteraction,
} from './controller';
import {
  INITIAL_SESSION_SNAPSHOT,
  type GameWebAiInteraction,
  type GameWebSessionSnapshot,
} from './game-web-session-types';
import { browserSaveMessage } from './storage/browser-save-error';

function safeErrorMessage(error: unknown): string {
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError) return '这份旧试玩记录不能套用到当前剧情。';
  return '这次操作没有完成，当前进度没有改变。可以重试或返回目录。';
}

type BootstrapGameWeb = (
  target: Window,
  onExternalChange: () => void,
) => Promise<GameWebBootstrapResult>;

interface DispatchContext {
  readonly confirmationText: string;
  readonly playerText?: string;
}

export class GameWebSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: GameWebSessionSnapshot = INITIAL_SESSION_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiGeneration = 0;
  private aiAbort: AbortController | null = null;
  private pendingInteraction: PreparedInteraction | null = null;
  private retryContext: DispatchContext | null = null;
  private readonly idleKeys = new Set<string>();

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

  private resetInteraction(): void {
    this.stopAi();
    this.pendingInteraction = null;
    this.retryContext = null;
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
        aiMode: result.resources.config.ai.mode,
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
          ? '另一个《隆中对》窗口正在游玩。关闭它后即可继续。'
          : '当前浏览器不能安全保存这段进度。',
    });
  }

  private externalChange(): void {
    this.resetInteraction();
    this.update({ phase: 'blocked', message: '进度已在其他窗口变化。请重新载入本页。' });
  }

  readonly startNew = async (): Promise<void> => {
    this.resetInteraction();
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
    this.resetInteraction();
    const bundle = this.begin();
    if (bundle === null) return;
    try {
      const view = await bundle.controller.load(slotId);
      this.update({ phase: 'playing', view, busy: false, retryAvailable: false });
    } catch (error) {
      this.fail(error);
    }
  };

  readonly turnPage = async (direction: 'previous' | 'next'): Promise<boolean> => {
    this.resetInteraction();
    const bundle = this.begin();
    if (bundle === null) return false;
    try {
      const view = await bundle.controller.turnPage(direction);
      this.update({ view, busy: false });
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly selectOption = async (option: FirstSliceRuntimeOption): Promise<boolean> => {
    this.stopAi();
    const bundle = this.begin();
    if (bundle === null) return false;
    const context = { confirmationText: option.confirmationText };
    try {
      const result = await bundle.controller.dispatchOption(option);
      this.update({ view: result.view, busy: false, retryAvailable: false });
      this.retryContext = null;
      if (result.aiExpression !== null && this.snapshot.aiCapability === 'available') {
        void this.startExpression(bundle, context, result.aiExpression);
      } else {
        this.update({ aiInteraction: { kind: 'idle' } });
      }
      return result.status !== 'rejected';
    } catch (error) {
      this.retryContext = context;
      this.update({
        busy: false,
        retryAvailable: bundle.controller.hasPendingRetry(),
        message: safeErrorMessage(error),
      });
      return false;
    }
  };

  readonly classifyDraft = async (playerText: string): Promise<boolean> => {
    if (this.snapshot.aiCapability === 'disabled') return false;
    const bundle = this.begin();
    if (bundle === null) return false;
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 6_000);
    this.update({ aiInteraction: { kind: 'classifying', statusText: '正在理解你的意思…' } });
    try {
      const candidate = await bundle.controller.classifyDraft(playerText, abort.signal);
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return false;
      this.aiAbort = null;
      this.update({ busy: false });
      if (candidate === null) {
        this.pendingInteraction = null;
        this.update({
          aiInteraction: {
            kind: 'classification_failed',
            message: this.clarificationMessage(),
          },
        });
        return false;
      }
      this.pendingInteraction = candidate;
      this.update({
        aiInteraction: { kind: 'candidate', confirmationText: candidate.confirmationText },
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
          message: '这次没有听清。草稿还在，可以重试或直接选择。',
        },
      });
      return false;
    }
  };

  private clarificationMessage(): string {
    const speakerName = this.snapshot.view?.interaction.respondingCharacterName;
    return speakerName === null || speakerName === undefined
      ? '眼前的情势还不足以把这句话变成行动。原话仍在，可以补充准备怎么做。'
      : `${speakerName}没有贸然替你补全意思，仍在等你说明。原话还在，可以再补一句。`;
  }

  readonly playerIdle = async (): Promise<boolean> => {
    const bundle = this.resources;
    const view = this.snapshot.view;
    const idle = view?.interaction.idle;
    if (
      bundle === null ||
      view === null ||
      idle === null ||
      idle === undefined ||
      this.snapshot.phase !== 'playing' ||
      this.snapshot.busy ||
      this.snapshot.aiInteraction.kind !== 'idle'
    ) {
      return false;
    }
    const idleKey = `${view.sceneId}|${view.pagination.spreadId}|${view.sequence}`;
    if (this.idleKeys.has(idleKey)) return false;
    this.idleKeys.add(idleKey);
    const speakerName = view.interaction.respondingCharacterName;
    this.update({
      aiInteraction: {
        kind: 'ambient',
        speakerName,
        text: idle.fallbackText,
        observableReaction: idle.observableReaction,
        transitionText: null,
      },
    });
    if (this.snapshot.aiCapability !== 'available') return true;
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 8_000);
    try {
      const result = await bundle.controller.generateAmbientExpression(abort.signal);
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration || result === null) return true;
      this.aiAbort = null;
      this.update({
        aiInteraction: {
          kind: 'ambient',
          speakerName: result.speakerName,
          text: result.text,
          observableReaction: result.observableReaction,
          transitionText: result.transitionText,
        },
      });
    } catch {
      this.target.clearTimeout(timeout);
      if (generation === this.aiGeneration) this.aiAbort = null;
    }
    return true;
  };

  readonly confirmInteraction = async (): Promise<boolean> => {
    const bundle = this.begin();
    const interaction = this.pendingInteraction;
    if (bundle === null || interaction === null) return false;
    const context = {
      confirmationText: interaction.confirmationText,
      playerText: interaction.playerText,
    };
    this.update({ aiInteraction: { kind: 'saving', confirmationText: context.confirmationText } });
    try {
      const result = await bundle.controller.dispatchPreparedInteraction(interaction);
      this.pendingInteraction = null;
      this.retryContext = null;
      this.update({ view: result.view, busy: false, retryAvailable: false });
      if (result.aiExpression !== null && this.snapshot.aiCapability === 'available') {
        void this.startExpression(bundle, context, result.aiExpression);
      } else {
        this.update({ aiInteraction: { kind: 'idle' } });
      }
      return true;
    } catch (error) {
      this.retryContext = context;
      this.update({
        busy: false,
        retryAvailable: bundle.controller.hasPendingRetry(),
        message: safeErrorMessage(error),
        aiInteraction: { kind: 'candidate', confirmationText: context.confirmationText },
      });
      return false;
    }
  };

  private fixedExpression(): GameWebAiInteraction {
    const view = this.snapshot.view;
    const line = view?.recentFeedbackLines.find(
      (candidate) => candidate.speakerName !== null && candidate.speakerId !== 'player',
    );
    return {
      kind: 'complete',
      speakerName: line?.speakerName ?? view?.interaction.respondingCharacterName ?? '对方',
      text: line?.text ?? '对方听见了你的话，也把它记了下来。',
      observableReaction:
        view?.page.character?.observableReaction ?? '对方把你的话听完，没有替你补上结论。',
      transitionText: null,
    };
  }

  private async startExpression(
    bundle: GameWebResources,
    context: DispatchContext,
    expression: FirstSliceAiExpression,
  ): Promise<void> {
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 8_000);
    const speakerName = this.snapshot.view?.interaction.respondingCharacterName ?? '张飞';
    this.update({
      busy: true,
      aiInteraction: { kind: 'expressing', speakerName, statusText: `${speakerName}正在回应…` },
    });
    try {
      const result = await bundle.controller.generateExpression(
        expression,
        speakerName,
        context.playerText,
        abort.signal,
      );
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return;
      this.aiAbort = null;
      this.update({ busy: false, aiInteraction: this.generatedInteraction(result) });
    } catch {
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return;
      this.aiAbort = null;
      this.update({ busy: false, aiInteraction: this.fixedExpression() });
    }
  }

  private generatedInteraction(result: GeneratedExpression): GameWebAiInteraction {
    return {
      kind: 'complete',
      speakerName: result.speakerName,
      text: result.text,
      observableReaction: result.observableReaction,
      transitionText: result.transitionText,
    };
  }

  readonly cancelAi = (): void => {
    const interaction = this.snapshot.aiInteraction;
    this.stopAi();
    if (interaction.kind === 'expressing') {
      this.update({ busy: false, aiInteraction: this.fixedExpression() });
      return;
    }
    this.pendingInteraction = null;
    this.update({ busy: false, message: null, aiInteraction: { kind: 'idle' } });
  };

  readonly acknowledgeAi = (): void => {
    this.update({ aiInteraction: { kind: 'idle' } });
  };

  readonly retry = async (): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null || !this.snapshot.retryAvailable) return false;
    try {
      const result = await bundle.controller.retryPending();
      const context = this.retryContext;
      this.retryContext = null;
      this.update({ view: result.view, busy: false, retryAvailable: false });
      if (
        result.aiExpression !== null &&
        context !== null &&
        this.snapshot.aiCapability === 'available'
      )
        void this.startExpression(bundle, context, result.aiExpression);
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  readonly returnToDirectory = async (): Promise<boolean> => {
    this.resetInteraction();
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
    this.resetInteraction();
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
    turnPage: model.turnPage,
    selectOption: model.selectOption,
    classifyDraft: model.classifyDraft,
    confirmInteraction: model.confirmInteraction,
    cancelAi: model.cancelAi,
    acknowledgeAi: model.acknowledgeAi,
    playerIdle: model.playerIdle,
    retry: model.retry,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
  };
}
