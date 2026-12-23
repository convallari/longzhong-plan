import {
  getCampaignAudioAsset,
  type CampaignAudioId,
  type CampaignAudioUsage,
} from './audio-catalog.js';
import { resolveCampaignAudioCue, type CampaignAudioCue } from './audio-cues.js';
import type { CampaignMusicCue } from './campaign-music.js';
import type { CampaignAudioSettings } from './audio-settings.js';

export type CampaignAudioPlayStatus = 'played' | 'locked' | 'disabled' | 'cooldown' | 'unavailable';

export interface CampaignAudioPlaybackEvent {
  readonly id: CampaignAudioId;
  readonly status: CampaignAudioPlayStatus;
  readonly atMs: number;
}

export interface CampaignAudioElement {
  volume: number;
  loop: boolean;
  currentTime: number;
  onended?: ((event: Event) => void) | null;
  play(): Promise<void>;
  pause(): void;
}

export interface BrowserAudioPortOptions {
  readonly settings: () => CampaignAudioSettings;
  readonly createElement?: (source: string) => CampaignAudioElement;
  readonly resumeAudio?: () => Promise<void>;
  readonly now?: () => number;
  readonly assetRoot?: string;
}

/** Browser-only playback state. It is intentionally absent from domain saves. */
export class BrowserCampaignAudioPort {
  private unlocked = false;
  private unlockInFlight: Promise<void> | null = null;
  private desiredMusicId: CampaignAudioId | null = null;
  private readonly lastPlayedAt = new Map<CampaignAudioId, number>();
  private readonly activeElements = new Map<CampaignAudioId, Set<CampaignAudioElement>>();
  private readonly playbackEvents: CampaignAudioPlaybackEvent[] = [];
  private readonly fadeTimers = new Set<ReturnType<typeof setTimeout>>();
  private readonly elementFadeTimers = new Map<
    CampaignAudioElement,
    Set<ReturnType<typeof setTimeout>>
  >();
  private readonly createElement: (source: string) => CampaignAudioElement;
  private readonly resumeAudio: () => Promise<void>;
  private readonly now: () => number;
  private readonly assetRoot: string;

  public constructor(private readonly options: BrowserAudioPortOptions) {
    this.createElement = options.createElement ?? ((source) => new Audio(source));
    this.resumeAudio = options.resumeAudio ?? createBrowserAudioResume();
    this.now = options.now ?? Date.now;
    this.assetRoot = (options.assetRoot ?? '/assets/audio').replace(/\/$/, '');
  }

  /** Call synchronously from the first click/keyboard gesture. */
  public unlock(): Promise<void> {
    if (this.unlocked) return this.unlockInFlight ?? Promise.resolve();
    this.unlocked = true;
    try {
      this.unlockInFlight = this.resumeAudio()
        .catch(() => {
          this.unlocked = false;
        })
        .finally(() => {
          this.unlockInFlight = null;
        });
      void this.resumeMusic();
    } catch {
      this.unlocked = false;
      this.unlockInFlight = null;
    }
    return this.unlockInFlight ?? Promise.resolve();
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  /** Bounded diagnostics for local previews and tests; never enters save state. */
  public getRecentPlaybackEvents(): readonly CampaignAudioPlaybackEvent[] {
    return [...this.playbackEvents];
  }

  public async play(id: CampaignAudioId): Promise<CampaignAudioPlayStatus> {
    const asset = getCampaignAudioAsset(id);
    if (asset.usage === 'music') return this.setMusic(id);
    if (!this.unlocked) {
      return this.recordStatus(id, 'locked');
    }
    const settings = this.options.settings();
    if (!settings.enabled || settings.muted || settings.effectsVolume === 0) {
      return this.recordStatus(id, 'disabled');
    }
    const now = this.now();
    const lastPlayedAt = this.lastPlayedAt.get(id);
    if (lastPlayedAt !== undefined && now - lastPlayedAt < asset.cooldownMs) {
      return this.recordStatus(id, 'cooldown', now);
    }
    let element: CampaignAudioElement | null = null;
    try {
      element = this.createElement(`${this.assetRoot}/${asset.fileName}`);
      const targetVolume = Math.min(1, asset.volume * settings.effectsVolume);
      this.fadeCompetingAmbience(asset.usage);
      element.volume = asset.usage === 'ambience' ? 0 : targetVolume;
      element.loop = asset.loop;
      this.track(id, element);
      await element.play();
      if (asset.usage === 'ambience') this.fadeIn(id, element, targetVolume);
      this.lastPlayedAt.set(id, now);
      return this.recordStatus(id, 'played', now);
    } catch {
      if (element !== null) this.untrack(id, element);
      return this.recordStatus(id, 'unavailable', now);
    }
  }

  public playCue(cue: CampaignAudioCue, variation = 0): Promise<CampaignAudioPlayStatus> {
    void this.unlock();
    return this.play(resolveCampaignAudioCue(cue, variation));
  }

  /** Selects the continuous score. The desired cue remains queued while autoplay is locked. */
  public setMusicCue(cue: CampaignMusicCue): Promise<CampaignAudioPlayStatus> {
    return this.setMusic(resolveCampaignAudioCue(cue));
  }

  public async setMusic(id: CampaignAudioId): Promise<CampaignAudioPlayStatus> {
    const asset = getCampaignAudioAsset(id);
    if (asset.usage !== 'music') throw new TypeError(`Audio asset is not music: ${id}`);
    this.desiredMusicId = id;
    if (!this.unlocked) return this.recordStatus(id, 'locked');
    const settings = this.options.settings();
    if (!settings.enabled || settings.muted || settings.musicVolume === 0) {
      return this.recordStatus(id, 'disabled');
    }
    if ((this.activeElements.get(id)?.size ?? 0) > 0) {
      return this.recordStatus(id, 'cooldown');
    }

    const now = this.now();
    const previousMusic = this.activeMusicElements();
    let element: CampaignAudioElement | null = null;
    try {
      element = this.createElement(`${this.assetRoot}/${asset.fileName}`);
      const targetVolume = Math.min(1, asset.volume * settings.musicVolume);
      element.volume = 0;
      element.loop = true;
      this.track(id, element);
      await element.play();
      this.fadeIn(id, element, targetVolume, 1_400);
      for (const previous of previousMusic) this.fadeOut(previous.id, previous.element, 1_400);
      return this.recordStatus(id, 'played', now);
    } catch {
      if (element !== null) this.untrack(id, element);
      return this.recordStatus(id, 'unavailable', now);
    }
  }

  public resumeMusic(): Promise<CampaignAudioPlayStatus | null> {
    return this.desiredMusicId === null
      ? Promise.resolve(null)
      : this.setMusic(this.desiredMusicId);
  }

  public stop(id: CampaignAudioId): void {
    const elements = this.activeElements.get(id);
    if (elements === undefined) return;
    for (const element of elements) {
      this.cancelElementFades(element);
      element.pause();
      element.currentTime = 0;
    }
    this.activeElements.delete(id);
  }

  public stopCue(cue: CampaignAudioCue, variation = 0): void {
    this.stop(resolveCampaignAudioCue(cue, variation));
  }

  public stopEffects(): void {
    for (const id of [...this.activeElements.keys()]) {
      if (getCampaignAudioAsset(id).usage !== 'music') this.stop(id);
    }
  }

  public stopAll(): void {
    for (const timer of this.fadeTimers) globalThis.clearTimeout(timer);
    this.fadeTimers.clear();
    this.elementFadeTimers.clear();
    for (const id of [...this.activeElements.keys()]) {
      this.stop(id);
    }
  }

  public refreshMusicVolume(): void {
    const settings = this.options.settings();
    if (!settings.enabled || settings.muted || settings.musicVolume === 0) {
      for (const { id } of this.activeMusicElements()) this.stop(id);
      return;
    }
    let desiredIsActive = false;
    for (const { id, element } of this.activeMusicElements()) {
      this.cancelElementFades(element);
      if (id === this.desiredMusicId) {
        desiredIsActive = true;
        element.volume = Math.min(1, getCampaignAudioAsset(id).volume * settings.musicVolume);
      } else {
        this.fadeOut(id, element, 300);
      }
    }
    if (!desiredIsActive) void this.resumeMusic();
  }

  private recordStatus(
    id: CampaignAudioId,
    status: CampaignAudioPlayStatus,
    atMs = this.now(),
  ): CampaignAudioPlayStatus {
    this.playbackEvents.push({ id, status, atMs });
    if (this.playbackEvents.length > 32)
      this.playbackEvents.splice(0, this.playbackEvents.length - 32);
    return status;
  }

  private fadeCompetingAmbience(incomingUsage: CampaignAudioUsage): void {
    const dominant = new Set<CampaignAudioUsage>([
      'ambience',
      'command',
      'intel',
      'achievement',
      'judgment',
      'scene-transition',
      'narrative-foley',
    ]);
    if (!dominant.has(incomingUsage)) return;
    for (const [id, elements] of this.activeElements) {
      if (getCampaignAudioAsset(id).usage !== 'ambience') continue;
      for (const element of elements)
        this.fadeOut(id, element, incomingUsage === 'ambience' ? 420 : 280);
    }
  }

  private activeMusicElements(): Array<{
    readonly id: CampaignAudioId;
    readonly element: CampaignAudioElement;
  }> {
    const music: Array<{ id: CampaignAudioId; element: CampaignAudioElement }> = [];
    for (const [id, elements] of this.activeElements) {
      if (getCampaignAudioAsset(id).usage !== 'music') continue;
      for (const element of elements) music.push({ id, element });
    }
    return music;
  }

  private fadeStepCount(durationMs: number): number {
    return Math.max(5, Math.round(durationMs / 40));
  }

  private fadeIn(
    id: CampaignAudioId,
    element: CampaignAudioElement,
    targetVolume: number,
    durationMs = 350,
  ): void {
    const steps = this.fadeStepCount(durationMs);
    for (let step = 1; step <= steps; step += 1) {
      this.scheduleFade(
        () => {
          if (!this.activeElements.get(id)?.has(element)) return;
          element.volume = targetVolume * (step / steps);
        },
        Math.round((durationMs * step) / steps),
        element,
      );
    }
  }

  private fadeOut(id: CampaignAudioId, element: CampaignAudioElement, durationMs: number): void {
    this.cancelElementFades(element);
    const initialVolume = element.volume;
    const steps = this.fadeStepCount(durationMs);
    for (let step = 1; step <= steps; step += 1) {
      this.scheduleFade(
        () => {
          if (!this.activeElements.get(id)?.has(element)) return;
          element.volume = initialVolume * (1 - step / steps);
          if (step === steps) {
            element.pause();
            element.currentTime = 0;
            this.untrack(id, element);
          }
        },
        Math.round((durationMs * step) / steps),
        element,
      );
    }
  }

  private scheduleFade(callback: () => void, delayMs: number, element: CampaignAudioElement): void {
    const timer = globalThis.setTimeout(() => {
      this.fadeTimers.delete(timer);
      const elementTimers = this.elementFadeTimers.get(element);
      elementTimers?.delete(timer);
      if (elementTimers?.size === 0) this.elementFadeTimers.delete(element);
      callback();
    }, delayMs);
    this.fadeTimers.add(timer);
    const elementTimers = this.elementFadeTimers.get(element) ?? new Set();
    elementTimers.add(timer);
    this.elementFadeTimers.set(element, elementTimers);
  }

  private cancelElementFades(element: CampaignAudioElement): void {
    const timers = this.elementFadeTimers.get(element);
    if (timers === undefined) return;
    for (const timer of timers) {
      globalThis.clearTimeout(timer);
      this.fadeTimers.delete(timer);
    }
    this.elementFadeTimers.delete(element);
  }

  private track(id: CampaignAudioId, element: CampaignAudioElement): void {
    const elements = this.activeElements.get(id) ?? new Set<CampaignAudioElement>();
    elements.add(element);
    this.activeElements.set(id, elements);
    element.onended = () => this.untrack(id, element);
  }

  private untrack(id: CampaignAudioId, element: CampaignAudioElement): void {
    this.cancelElementFades(element);
    const elements = this.activeElements.get(id);
    if (elements === undefined) return;
    elements.delete(element);
    if (elements.size === 0) this.activeElements.delete(id);
  }
}

function createBrowserAudioResume(): () => Promise<void> {
  let context: AudioContext | null = null;
  return async () => {
    if (typeof window === 'undefined' || window.AudioContext === undefined) {
      return;
    }
    context ??= new window.AudioContext();
    if (context.state === 'suspended') {
      await context.resume();
    }
  };
}
