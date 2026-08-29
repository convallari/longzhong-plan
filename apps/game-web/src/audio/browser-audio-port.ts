import { getCampaignAudioAsset, type CampaignAudioId } from './audio-catalog.js';
import { resolveCampaignAudioCue, type CampaignAudioCue } from './audio-cues.js';
import type { CampaignAudioSettings } from './audio-settings.js';

export type CampaignAudioPlayStatus = 'played' | 'locked' | 'disabled' | 'cooldown' | 'unavailable';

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
  private readonly lastPlayedAt = new Map<CampaignAudioId, number>();
  private readonly activeElements = new Map<CampaignAudioId, Set<CampaignAudioElement>>();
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
    } catch {
      this.unlocked = false;
      this.unlockInFlight = null;
    }
    return this.unlockInFlight ?? Promise.resolve();
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public async play(id: CampaignAudioId): Promise<CampaignAudioPlayStatus> {
    if (!this.unlocked) {
      return 'locked';
    }
    const settings = this.options.settings();
    if (!settings.enabled || settings.muted || settings.effectsVolume === 0) {
      return 'disabled';
    }
    const asset = getCampaignAudioAsset(id);
    if (asset.loop && (this.activeElements.get(id)?.size ?? 0) > 0) {
      return 'cooldown';
    }
    const now = this.now();
    const lastPlayedAt = this.lastPlayedAt.get(id);
    if (lastPlayedAt !== undefined && now - lastPlayedAt < asset.cooldownMs) {
      return 'cooldown';
    }
    let element: CampaignAudioElement | null = null;
    try {
      element = this.createElement(`${this.assetRoot}/${asset.fileName}`);
      element.volume = Math.min(1, asset.volume * settings.effectsVolume);
      element.loop = asset.loop;
      this.track(id, element);
      await element.play();
      this.lastPlayedAt.set(id, now);
      return 'played';
    } catch {
      if (element !== null) this.untrack(id, element);
      return 'unavailable';
    }
  }

  public playCue(cue: CampaignAudioCue, variation = 0): Promise<CampaignAudioPlayStatus> {
    return this.play(resolveCampaignAudioCue(cue, variation));
  }

  public stop(id: CampaignAudioId): void {
    const elements = this.activeElements.get(id);
    if (elements === undefined) return;
    for (const element of elements) {
      element.pause();
      element.currentTime = 0;
    }
    this.activeElements.delete(id);
  }

  public stopCue(cue: CampaignAudioCue, variation = 0): void {
    this.stop(resolveCampaignAudioCue(cue, variation));
  }

  public stopAll(): void {
    for (const id of [...this.activeElements.keys()]) {
      this.stop(id);
    }
  }

  private track(id: CampaignAudioId, element: CampaignAudioElement): void {
    const elements = this.activeElements.get(id) ?? new Set<CampaignAudioElement>();
    elements.add(element);
    this.activeElements.set(id, elements);
    element.onended = () => this.untrack(id, element);
  }

  private untrack(id: CampaignAudioId, element: CampaignAudioElement): void {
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
