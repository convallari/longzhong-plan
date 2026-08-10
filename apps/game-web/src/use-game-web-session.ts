import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type {
  FirstSliceAiExpression,
  FirstSliceDispatchResult,
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
} from '@longzhong/game-runtime';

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
  type GameWebTranscriptEntry,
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
  readonly playerText?: string;
}

export class GameWebSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: GameWebSessionSnapshot = INITIAL_SESSION_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiGeneration = 0;
  private aiAbort: AbortController | null = null;
  private pendingView: FirstSliceRuntimeView | null = null;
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
    this.pendingView = null;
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
      this.update({ transcript: [] });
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
      this.update({ transcript: [] });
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
    const context = {};
    try {
      const result = await bundle.controller.dispatchOption(option);
      this.retryContext = null;
      this.publishOrRespond(bundle, result, context);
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
    const bundle = this.begin();
    if (bundle === null) return false;
    this.stopAi();
    const generation = this.aiGeneration;
    const abort = new AbortController();
    this.aiAbort = abort;
    const timeout = this.target.setTimeout(() => abort.abort(), 6_000);
    this.update({ aiInteraction: { kind: 'classifying', statusText: '正在把你的话带入现场…' } });
    try {
      let interaction: PreparedInteraction;
      try {
        interaction = await bundle.controller.prepareDraft(
          playerText,
          this.snapshot.aiCapability === 'available',
          abort.signal,
        );
      } catch {
        if (generation !== this.aiGeneration) return false;
        interaction = await bundle.controller.prepareDraft(playerText, false);
      }
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return false;
      this.aiAbort = null;
      this.update({ aiInteraction: { kind: 'saving', confirmationText: playerText } });
      const result = await bundle.controller.dispatchPreparedInteraction(interaction);
      this.retryContext = null;
      this.publishOrRespond(bundle, result, { playerText });
      return true;
    } catch (error) {
      this.target.clearTimeout(timeout);
      if (generation !== this.aiGeneration) return false;
      this.aiAbort = null;
      this.retryContext = { playerText };
      this.update({
        busy: false,
        retryAvailable: bundle.controller.hasPendingRetry(),
        message: safeErrorMessage(error),
        aiInteraction: { kind: 'idle' },
      });
      return false;
    }
  };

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

  private fixedExpression(view: FirstSliceRuntimeView | null): GameWebAiInteraction {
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
    fallbackView: FirstSliceRuntimeView,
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
      this.update({ busy: false, aiInteraction: this.fixedExpression(fallbackView) });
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
      this.update({ busy: false, aiInteraction: this.fixedExpression(this.pendingView) });
      return;
    }
    this.update({ busy: false, message: null, aiInteraction: { kind: 'idle' } });
  };

  readonly acknowledgeAi = (): void => {
    const interaction = this.snapshot.aiInteraction;
    const nextView = this.pendingView;
    if (interaction.kind === 'complete') this.appendCompletedTurn(interaction);
    this.pendingView = null;
    this.update({
      ...(nextView === null ? {} : { view: nextView }),
      aiInteraction: { kind: 'idle' },
    });
  };

  readonly retry = async (): Promise<boolean> => {
    const bundle = this.begin();
    if (bundle === null || !this.snapshot.retryAvailable) return false;
    try {
      const result = await bundle.controller.retryPending();
      const context = this.retryContext;
      this.retryContext = null;
      this.publishOrRespond(bundle, result, context ?? {});
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  };

  private publishOrRespond(
    bundle: GameWebResources,
    result: FirstSliceDispatchResult,
    context: DispatchContext,
  ): void {
    this.update({ busy: false, retryAvailable: false, message: null });
    if (context.playerText !== undefined) {
      this.appendTranscript({
        kind: 'dialogue',
        speakerName: '我',
        text: context.playerText,
        sequence: result.view.sequence,
      });
    }
    if (result.aiExpression === null) {
      this.update({ view: result.view, aiInteraction: { kind: 'idle' } });
      return;
    }
    this.pendingView = result.view;
    if (this.snapshot.aiCapability === 'available') {
      void this.startExpression(bundle, context, result.aiExpression, result.view);
      return;
    }
    this.update({ aiInteraction: this.fixedExpression(result.view) });
  }

  private appendTranscript(input: {
    readonly kind: GameWebTranscriptEntry['kind'];
    readonly speakerName: string | null;
    readonly text: string;
    readonly sequence: number;
  }): void {
    const continuityId = this.snapshot.view?.page.continuityId;
    if (continuityId === undefined) return;
    const entry: GameWebTranscriptEntry = {
      entryId: `transcript.${input.sequence}.${this.snapshot.transcript.length}`,
      continuityId,
      kind: input.kind,
      speakerName: input.speakerName,
      text: input.text,
    };
    this.update({ transcript: [...this.snapshot.transcript, entry] });
  }

  private appendCompletedTurn(
    interaction: Extract<GameWebAiInteraction, { readonly kind: 'complete' }>,
  ): void {
    const sequence = this.pendingView?.sequence ?? this.snapshot.view?.sequence ?? 0;
    this.appendTranscript({
      kind: 'narration',
      speakerName: null,
      text: interaction.observableReaction,
      sequence,
    });
    this.appendTranscript({
      kind: 'dialogue',
      speakerName: interaction.speakerName,
      text: interaction.text,
      sequence,
    });
    if (interaction.transitionText !== null) {
      this.appendTranscript({
        kind: 'narration',
        speakerName: null,
        text: interaction.transitionText,
        sequence,
      });
    }
  }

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
    cancelAi: model.cancelAi,
    acknowledgeAi: model.acknowledgeAi,
    playerIdle: model.playerIdle,
    retry: model.retry,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
  };
}
