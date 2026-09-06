/* eslint-disable max-lines -- existing session coordinator; mini-game orchestration is extracted. */
import type { SaveSlotId } from '@longzhong/contracts';

import {
  act3WorldDirectoryState,
  INITIAL_ACT3_WORLD_SESSION_SNAPSHOT,
  LIVE_AI_REQUIRED_MESSAGE,
  type Act3WorldDeleteTarget,
  type Act3WorldSessionSnapshot,
} from './act3-world-session-types';
import { bootstrapGameWeb, type GameWebResources } from './bootstrap';
import { createBrowserWorldSlotId } from './controller';
import { CampaignMiniGameSession } from './minigame/campaign-minigame-session';
import { planCampaignAudioTransition, type CampaignAudioCue } from './audio';
import type { PlayerInputMode } from './player-input-mode';
import { PlayerCompositionAutonomy } from './player-composition-activity';
import { safeWorldErrorMessage, worldResponseDiagnostic } from './world-error-message';
import * as worldSessionAudio from './world-session-audio';
import {
  canInterruptAutomaticEvolution,
  canRetrySceneFailure,
  canStartPlayerSubmission,
  shouldResumeInterruptedBeat,
} from './world-session-automatic-evolution';
import { listWorldDirectorySlots, refreshWorldDirectorySlots } from './world-session-directory';
import { deleteWorldSlot, returnToWorldDirectory } from './world-session-directory-actions';
import {
  createWorldSessionProgressPresenter,
  type PresentationPause,
} from './world-session-presentation';

export class Act3WorldSessionModel {
  private resources: GameWebResources | null = null;
  private snapshot: Act3WorldSessionSnapshot = INITIAL_ACT3_WORLD_SESSION_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private aiAbort: AbortController | null = null;
  private hasLoadedWorld = false;
  private readonly playerCompositionAutonomy: PlayerCompositionAutonomy;
  private readonly presentProgress;
  private readonly miniGameSession: CampaignMiniGameSession;
  private miniGameEnabled = false;

  constructor(
    private readonly target: Window,
    private readonly bootstrap: typeof bootstrapGameWeb = bootstrapGameWeb,
    private readonly presentationPause: PresentationPause = (durationMs) =>
      new Promise((resolve) => target.setTimeout(resolve, durationMs)),
    private readonly audio: worldSessionAudio.WorldSessionAudioRuntime = worldSessionAudio.createWorldSessionAudio(
      target,
    ),
  ) {
    this.snapshot = {
      ...INITIAL_ACT3_WORLD_SESSION_SNAPSHOT,
      audioSettings: this.audio.audioSettingsStore.read(),
    };
    this.miniGameSession = new CampaignMiniGameSession(target);
    this.presentProgress = createWorldSessionProgressPresenter(
      () => this.snapshot,
      (change) => this.update(change),
      this.presentationPause,
    );
    this.playerCompositionAutonomy = new PlayerCompositionAutonomy(
      target,
      () => ({
        snapshot: this.snapshot,
        resourcesReady: this.resources !== null,
        worldLoaded: this.hasLoadedWorld,
        miniGameEnabled: this.miniGameEnabled,
      }),
      (delay) => {
        if (delay === 0) void this.settleAct();
        else void this.tick(delay);
      },
      this.interruptAutomaticEvolution,
    );
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): Act3WorldSessionSnapshot => this.snapshot;
  private update(change: Partial<Act3WorldSessionSnapshot>): void {
    const previousView = this.snapshot.view;
    this.snapshot = { ...this.snapshot, ...change };
    for (const cue of planCampaignAudioTransition(previousView, this.snapshot.view)) {
      this.sound(cue, this.snapshot.view?.revision ?? 0);
    }
    this.listeners.forEach((listener) => listener());
    this.playerCompositionAutonomy.schedule();
  }
  private updateFailure(error: unknown, change: Partial<Act3WorldSessionSnapshot>): void {
    this.update({
      ...change,
      message: safeWorldErrorMessage(error),
      lastAiDiagnostic: worldResponseDiagnostic(error),
    });
  }

  private controller(resources = this.resources) {
    if (resources === null) throw new Error('Campaign WorldState v8 controller is unavailable');
    return resources.worldController;
  }

  private sound(cue: CampaignAudioCue, variation = 0): void {
    worldSessionAudio.playWorldSessionAudioCue(this.audio, cue, variation);
  }

  private stopEvolution(): void {
    this.playerCompositionAutonomy.clearTimer();
    this.aiAbort?.abort();
    this.aiAbort = null;
    this.miniGameSession.stop();
  }

  get isMiniGameEnabled(): boolean {
    return this.miniGameEnabled;
  }

  private readonly interruptAutomaticEvolution = (): void => {
    if (!canInterruptAutomaticEvolution(this.snapshot)) return;
    const abort = this.aiAbort;
    this.aiAbort = null;
    abort?.abort();
    this.update({
      view: this.hasLoadedWorld ? this.controller().snapshot() : this.snapshot.view,
      busy: false,
      busyStage: null,
      concealedBeats: null,
      message: null,
    });
  };

  readonly setPlayerCompositionActive = (active: boolean): void =>
    this.playerCompositionAutonomy.setActive(active);

  private resetPlayerCompositionActivity(): void {
    this.playerCompositionAutonomy.reset();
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

  readonly playAudioCue = (cue: CampaignAudioCue): void =>
    worldSessionAudio.playWorldSessionAudioCue(this.audio, cue, this.snapshot.view?.revision ?? 0);

  readonly unlockAudio = (): void => worldSessionAudio.unlockWorldSessionAudio(this.audio);

  readonly setAudioMuted = (muted: boolean): void =>
    this.update({ audioSettings: worldSessionAudio.setWorldSessionAudioMuted(this.audio, muted) });

  readonly setEffectsVolume = (effectsVolume: number): void =>
    this.update({
      audioSettings: worldSessionAudio.setWorldSessionEffectsVolume(this.audio, effectsVolume),
    });

  readonly setMusicVolume = (musicVolume: number): void =>
    this.update({
      audioSettings: worldSessionAudio.setMusicVolume(this.audio, musicVolume),
    });

  readonly boot = async (): Promise<void> => {
    const generation = ++this.generation;
    this.stopEvolution();
    worldSessionAudio.stopWorldSessionAudio(this.audio);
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
      this.miniGameEnabled = result.resources.config.miniGame.enabled;
      const slots = await listWorldDirectorySlots(result.resources);
      this.update({
        phase: 'directory',
        slots,
        activeSlotId: null,
        view: null,
        busy: false,
        message: result.resources.config.ai.mode === 'live' ? null : LIVE_AI_REQUIRED_MESSAGE,
        aiMode: result.resources.config.ai.mode,
        debugEnabled: result.resources.config.debugEnabled,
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
      this.sound(view.recap?.status === 'ready' ? 'recordSealed' : 'judgmentUnfavorable');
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
      if (view.recap?.status === 'ready') this.sound('judgmentFavorable');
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
    this.unlockAudio();
    this.resetPlayerCompositionActivity();
    this.update({ busy: true, message: null, lastAiDiagnostic: null });
    try {
      const slotId = createBrowserWorldSlotId(Date.now());
      const view = await this.controller().startNew(slotId);
      this.hasLoadedWorld = true;
      this.update({
        phase: 'playing',
        activeSlotId: slotId,
        view,
        busy: true,
        busyStage: 'advancing',
      });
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
    this.unlockAudio();
    this.resetPlayerCompositionActivity();
    this.update({ busy: true, busyStage: 'arbitrating', message: null });
    try {
      const view = await this.controller().load(slotId);
      this.hasLoadedWorld = true;
      this.update({ activeSlotId: slotId });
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
    this.unlockAudio();
    this.sound('uiConfirm');
    if (interruptingAutomation) this.aiAbort?.abort();
    this.update({ busy: true, message: null });
    const abort = new AbortController();
    this.aiAbort = abort;
    try {
      const step = await this.controller().recordPlayerInput(text, inputMode);
      this.update({ view: step.view, busy: true, busyStage: 'arbitrating' });
      this.sound('recordCommitted');
      onPlayerRecorded?.();
      this.resetPlayerCompositionActivity();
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

  readonly playMiniGame = (container: HTMLElement): Promise<boolean> => {
    if (this.resources === null || this.snapshot.view === null || this.snapshot.busy) {
      return Promise.resolve(false);
    }
    return this.miniGameSession.run({
      resources: this.resources,
      view: this.snapshot.view,
      audioSettings: this.snapshot.audioSettings,
      target: this.target,
      container,
      update: (change) => this.update(change),
      snapshot: () => this.controller().snapshot(),
      sound: (cue) => this.sound(cue),
    });
  };

  readonly pause = async (): Promise<boolean> => {
    if (this.resources === null || !this.hasLoadedWorld) return false;
    this.stopEvolution();
    try {
      const view = await this.controller().pause();
      this.update({ view, busy: false, busyStage: null, message: null });
      worldSessionAudio.stopWorldSessionAudio(this.audio);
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
    const view = this.snapshot.view;
    if (
      this.resources === null ||
      !this.hasLoadedWorld ||
      this.snapshot.busy ||
      view === null ||
      (!canRetrySceneFailure(view) &&
        view.interactionStage === null &&
        view.action.pendingEvidenceInteractionId === null)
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
    return returnToWorldDirectory({
      resources: this.resources,
      hasLoadedWorld: this.hasLoadedWorld,
      pause: this.pause,
      resetActivity: () => this.resetPlayerCompositionActivity(),
      refreshSlots: this.refreshSlots,
      setHasLoadedWorldFalse: () => {
        this.hasLoadedWorld = false;
      },
      update: (change) =>
        this.update({ ...act3WorldDirectoryState(this.snapshot.slots), ...change }),
    });
  };

  readonly deleteSlot = async (target: Act3WorldDeleteTarget): Promise<boolean> => {
    if (this.resources === null || this.snapshot.busy) return false;
    return deleteWorldSlot({
      resources: this.resources,
      target,
      activeSlotId: this.snapshot.activeSlotId,
      busy: this.snapshot.busy,
      update: (change) => this.update(change),
      updateFailure: (error, change) => this.updateFailure(error, change),
      listSlots: () => listWorldDirectorySlots(this.resources!),
    });
  };

  readonly refreshSlots = (): Promise<boolean> =>
    refreshWorldDirectorySlots(
      this.resources,
      (slots) => this.update({ slots }),
      (error) => this.updateFailure(error, { busy: false }),
    );

  readonly close = async (): Promise<void> => {
    this.stopEvolution();
    worldSessionAudio.stopWorldSessionAudio(this.audio);
    this.playerCompositionAutonomy.close();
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
