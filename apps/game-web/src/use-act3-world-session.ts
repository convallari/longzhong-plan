import type { SaveSlotId } from '@longzhong/contracts';

import {
  INITIAL_ACT3_WORLD_SESSION_SNAPSHOT,
  LIVE_AI_REQUIRED_MESSAGE,
  type Act3WorldDeleteTarget,
  type Act3WorldSessionSnapshot,
} from './act3-world-session-types';
import { bootstrapGameWeb, type GameWebResources } from './bootstrap';
import { createBrowserWorldSlotId } from './controller';
import type { CampaignAudioCue } from './audio';
import { AiGatewayRequestError } from './ai/http-world-ai-port';
import type { PlayerInputMode } from './player-input-mode';
import { safeWorldErrorMessage } from './world-error-message';
import {
  canInterruptAutomaticEvolution,
  canScheduleAutomaticEvolution,
  canStartPlayerSubmission,
  shouldResumeInterruptedBeat,
} from './world-session-automatic-evolution';

type PresentationPause = (durationMs: number) => Promise<void>;
const EVENT_PRESENTATION_PAUSE_MS = 2_000;
const BEAT_REVEAL_PAUSE_MS = 2_000;

export class Act3WorldSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: Act3WorldSessionSnapshot = INITIAL_ACT3_WORLD_SESSION_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiAbort: AbortController | null = null;
  private automaticEvolutionTimer: number | null = null;
  private hasLoadedWorld = false;

  constructor(
    private readonly target: Window,
    private readonly bootstrap: typeof bootstrapGameWeb = bootstrapGameWeb,
    private readonly presentationPause: PresentationPause = (durationMs) =>
      new Promise((resolve) => target.setTimeout(resolve, durationMs)),
  ) {
    this.target.document?.addEventListener('visibilitychange', this.visibilityChange);
  }

  private readonly visibilityChange = (): void => this.scheduleAutomaticEvolution();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): Act3WorldSessionSnapshot => this.snapshot;

  private update(change: Partial<Act3WorldSessionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
    this.scheduleAutomaticEvolution();
  }

  private updateFailure(error: unknown, change: Partial<Act3WorldSessionSnapshot>): void {
    this.update({
      ...change,
      message: safeWorldErrorMessage(error),
      ...(error instanceof AiGatewayRequestError && error.diagnostic !== null
        ? { lastAiDiagnostic: error.diagnostic }
        : {}),
    });
  }

  private controller(resources = this.resources) {
    if (resources === null) throw new Error('Campaign WorldState v7 controller is unavailable');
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

  private stopEvolution(): void {
    this.clearAutomaticEvolutionTimer();
    this.aiAbort?.abort();
    this.aiAbort = null;
  }

  private clearAutomaticEvolutionTimer(): void {
    if (this.automaticEvolutionTimer === null) return;
    this.target.clearTimeout(this.automaticEvolutionTimer);
    this.automaticEvolutionTimer = null;
  }

  private scheduleAutomaticEvolution(): void {
    const view = this.snapshot.view;
    const delay = view?.action.automaticAdvanceDelayMs ?? null;
    const eligible = canScheduleAutomaticEvolution(
      this.snapshot,
      this.resources !== null,
      this.hasLoadedWorld,
      (this.target.document?.visibilityState ?? 'visible') === 'visible',
    );
    if (!eligible || delay === null) {
      this.clearAutomaticEvolutionTimer();
      return;
    }
    if (this.automaticEvolutionTimer !== null) return;
    this.automaticEvolutionTimer = this.target.setTimeout(() => {
      this.automaticEvolutionTimer = null;
      if (delay === 0) void this.settleAct();
      else void this.tick(delay);
    }, delay);
  }

  private sound(cue: CampaignAudioCue, variation = 0): void {
    const port = this.resources?.audioPort;
    if (port === undefined) return;
    void port.unlock().then(() => port.playCue(cue, variation));
  }

  private async openVisibleAct(
    view: NonNullable<Act3WorldSessionSnapshot['view']>,
  ): Promise<NonNullable<Act3WorldSessionSnapshot['view']>> {
    this.update({ phase: 'playing', view, busy: true, busyStage: 'advancing' });
    const abort = new AbortController();
    this.aiAbort = abort;
    const result = await this.controller().openAct(this.presentProgress, abort.signal);
    this.aiAbort = null;
    this.update({ view: result.view, busy: false, busyStage: null });
    return result.view;
  }

  readonly playAudioCue = (cue: CampaignAudioCue): void => {
    this.sound(cue, this.snapshot.view?.revision ?? 0);
  };

  readonly setAudioMuted = (muted: boolean): void => {
    if (this.resources === null) return;
    if (!muted) this.sound('uiConfirm');
    const audioSettings = this.resources.audioSettingsStore.setMuted(muted);
    if (muted) this.resources.audioPort.stopAll();
    this.update({ audioSettings });
  };

  readonly setEffectsVolume = (effectsVolume: number): void => {
    if (this.resources === null) return;
    this.sound('uiConfirm');
    this.update({
      audioSettings: this.resources.audioSettingsStore.setEffectsVolume(effectsVolume),
    });
  };

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.stopEvolution();
    this.update({
      phase: 'booting',
      busy: false,
      busyStage: null,
      message: null,
      lastAiDiagnostic: null,
      debugEnabled: false,
    });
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
        debugEnabled: result.resources.config.debugEnabled,
        audioSettings: result.resources.audioSettingsStore.read(),
      });
    } catch (error) {
      this.updateFailure(error, { phase: 'blocked', busy: false });
    }
  };

  readonly settleAct = async (): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, busyStage: 'advancing', message: null });
    try {
      const view = await this.controller().settleAct();
      this.update({ view, busy: false, busyStage: null });
      this.sound(view.recap?.status === 'ready' ? 'judgmentFavorable' : 'judgmentUnfavorable');
      return true;
    } catch (error) {
      const view = this.controller().snapshot();
      this.updateFailure(error, { view, busy: false, busyStage: null });
      return false;
    }
  };
  readonly retryRecap = async (actId?: string): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, busyStage: 'advancing', message: null });
    try {
      const view = await this.controller().retryRecap(actId);
      this.update({ view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      this.updateFailure(error, { busy: false, busyStage: null });
      return false;
    }
  };
  readonly enterNextAct = async (): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, busyStage: 'advancing', message: null });
    try {
      const entered = await this.controller().enterNextAct();
      this.update({ view: entered, busy: true, busyStage: 'advancing' });
      const cue = entered.act.ordinal === 6 ? 'importantSceneTransition' : 'pageTurn';
      this.sound(cue, entered.act.ordinal);
      await this.openVisibleAct(entered);
      return true;
    } catch (error) {
      this.aiAbort = null;
      this.updateFailure(error, {
        view: this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view,
        busy: false,
        busyStage: null,
      });
      return false;
    }
  };

  readonly generateBiography = async (): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, busyStage: 'advancing', message: null });
    try {
      const pending =
        this.snapshot.view?.actRecaps.filter((recap) => recap.status !== 'ready') ?? [];
      let latest = this.snapshot.view;
      for (const recap of pending) latest = await this.controller().retryRecap(recap.actId);
      if (latest?.actRecaps.some((recap) => recap.status !== 'ready')) {
        this.update({
          view: latest,
          busy: false,
          busyStage: null,
          message: '仍有幕记未能成文；六幕史实已保存，可以稍后再次补写。',
        });
        return false;
      }
      const view = await this.controller().generateBiography();
      this.update({ view, busy: false, busyStage: null });
      if (view.biography.status === 'ready') this.sound('achievementUnlocked');
      return true;
    } catch (error) {
      this.updateFailure(error, { busy: false, busyStage: null });
      return false;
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
    this.update({ busy: true, message: null, lastAiDiagnostic: null });
    try {
      const view = await this.controller().startNew(createBrowserWorldSlotId(Date.now()));
      this.hasLoadedWorld = true;
      this.update({ phase: 'playing', view, busy: true, busyStage: 'advancing' });
      this.sound('bookOpen');
      await this.openVisibleAct(view);
      return true;
    } catch (error) {
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.updateFailure(error, { view, busy: false, busyStage: null });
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
      const opened = await this.openVisibleAct(view);
      return shouldResumeInterruptedBeat(opened) ? this.retryEvolution() : true;
    } catch (error) {
      this.updateFailure(error, { busy: false });
      return false;
    }
  };

  readonly submit = async (
    playerText: string,
    inputMode: PlayerInputMode = 'speech',
    onPlayerRecorded?: () => void,
  ): Promise<boolean> => {
    const interruptingAutomation = canInterruptAutomaticEvolution(this.snapshot);
    if (!canStartPlayerSubmission(this.snapshot, this.resources !== null)) return false;
    const text = playerText.trim();
    if (text.length === 0) return false;
    if (interruptingAutomation) this.aiAbort?.abort();
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const step = await this.controller().recordPlayerInput(text, inputMode);
      this.update({ view: step.view, busy: true, busyStage: 'arbitrating' });
      onPlayerRecorded?.();
      const view = await this.controller().runInteraction(
        step.arbitrationRequest,
        this.presentProgress,
        abort.signal,
      );
      if (this.aiAbort !== abort) return false;
      this.aiAbort = null;
      this.update({ view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      if (this.aiAbort !== abort || abort.signal.aborted) return false;
      this.aiAbort = null;
      const view = this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view;
      this.updateFailure(error, { view, busy: false, busyStage: null });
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
    this.update({ busy: true, busyStage: 'autonomous', message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const result = await this.controller().tick(elapsedMs, this.presentProgress, abort.signal);
      if (this.aiAbort !== abort) return false;
      this.aiAbort = null;
      this.update({ view: result.view, busy: false, busyStage: null });
      return true;
    } catch (error) {
      if (this.aiAbort !== abort || abort.signal.aborted) return false;
      this.aiAbort = null;
      const view = this.controller().snapshot();
      this.updateFailure(error, { view, busy: false, busyStage: null });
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
      this.updateFailure(error, { busy: false });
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
      const view = this.controller().snapshot();
      this.updateFailure(error, { view, busy: false, busyStage: null });
      return false;
    }
  };

  readonly retryEvolution = async (): Promise<boolean> => {
    if (
      this.resources === null ||
      !this.hasLoadedWorld ||
      this.snapshot.busy ||
      (this.snapshot.view?.pauseReason !== 'ai_failure' &&
        this.snapshot.view?.interactionStage === null &&
        this.snapshot.view?.action.pendingEvidenceInteractionId === null)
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
      this.updateFailure(error, {
        view: this.controller().snapshot(),
        busy: false,
        busyStage: null,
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
      this.updateFailure(error, { busy: false });
      return false;
    }
  };

  readonly deleteSlot = async (target: Act3WorldDeleteTarget): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    this.update({ busy: true, message: null });
    try {
      if (target.kind === 'legacy') await this.resources.legacySavePort.delete(target.slotId);
      else if (target.kind === 'old-world') {
        await this.controller().deleteIncompatibleSlot(target.slotId);
      } else await this.controller().deleteSlot(target.slotId);
      const slots = await this.directorySlots();
      this.update({ slots, busy: false });
      return true;
    } catch (error) {
      this.updateFailure(error, { busy: false });
      return false;
    }
  };

  readonly close = async (): Promise<void> => {
    this.stopEvolution();
    this.target.document?.removeEventListener('visibilitychange', this.visibilityChange);
    this.generation += 1;
    const current = this.resources;
    this.resources = null;
    if (current !== null) {
      if (this.hasLoadedWorld && !current.worldController.snapshot().paused) {
        await current.worldController.pause().catch(() => undefined);
      }
      await current.close();
    }
    this.hasLoadedWorld = false;
  };
}
