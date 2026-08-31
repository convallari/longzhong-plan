import { describe, expect, it, vi } from 'vitest';

import { BrowserCampaignAudioPort } from '../../apps/game-web/src/audio/browser-audio-port.js';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  CampaignAudioSettingsStore,
  DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
  parseCampaignAudioSettings,
} from '../../apps/game-web/src/audio/audio-settings.js';

describe('campaign audio settings', () => {
  it('defaults to enabled at 70% and keeps settings outside domain state', () => {
    expect(parseCampaignAudioSettings(null)).toEqual({
      enabled: true,
      effectsVolume: 0.7,
      muted: false,
    });
    expect(parseCampaignAudioSettings('{bad')).toBe(DEFAULT_CAMPAIGN_AUDIO_SETTINGS);
  });

  it('persists mute and clamped effects volume in its dedicated local key', () => {
    const values = new Map<string, string>();
    const store = new CampaignAudioSettingsStore({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    });

    store.setMuted(true);
    const updated = store.setEffectsVolume(2);

    expect(updated).toEqual({ enabled: true, effectsVolume: 1, muted: true });
    expect([...values.keys()]).toEqual([AUDIO_SETTINGS_STORAGE_KEY]);

    expect(store.setEffectsVolume(Number.NaN).effectsVolume).toBe(0.7);
  });
});

// Port lifecycle assertions share one browser-element test seam.
// eslint-disable-next-line max-lines-per-function
describe('browser campaign audio port', () => {
  it('does not play before the first user-gesture unlock', async () => {
    const play = vi.fn(async () => undefined);
    const port = new BrowserCampaignAudioPort({
      settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
      createElement: () => ({ volume: 0, loop: false, currentTime: 0, play, pause: vi.fn() }),
    });

    expect(await port.play('audio.ui.click.soft.v1')).toBe('locked');
    expect(play).not.toHaveBeenCalled();
  });

  it('becomes available synchronously inside the first user gesture', async () => {
    let finishResume: () => void = () => undefined;
    const port = new BrowserCampaignAudioPort({
      settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
      resumeAudio: () =>
        new Promise<void>((resolve) => {
          finishResume = resolve;
        }),
    });

    const unlocking = port.unlock();
    expect(port.isUnlocked()).toBe(true);
    finishResume();
    await unlocking;
  });

  it('unlocks from the first semantic cue and records the actual playback outcome', async () => {
    const resumeAudio = vi.fn(async () => undefined);
    const play = vi.fn(async () => undefined);
    const port = new BrowserCampaignAudioPort({
      settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
      resumeAudio,
      now: () => 1_234,
      createElement: () => ({ volume: 0, loop: false, currentTime: 0, play, pause: vi.fn() }),
    });

    expect(await port.playCue('uiConfirm')).toBe('played');
    expect(resumeAudio).toHaveBeenCalledOnce();
    expect(play).toHaveBeenCalledOnce();
    expect(port.getRecentPlaybackEvents()).toEqual([
      { id: 'audio.ui.click.soft.v1', status: 'played', atMs: 1_234 },
    ]);
  });

  it('applies master volume, cooldown, and mute without throwing', async () => {
    let now = 1_000;
    let muted = false;
    const elements: Array<{ source: string; volume: number; loop: boolean }> = [];
    const port = new BrowserCampaignAudioPort({
      settings: () => ({ enabled: true, effectsVolume: 0.7, muted }),
      resumeAudio: async () => undefined,
      now: () => now,
      createElement: (source) => {
        const tracked = { source, volume: 0, loop: false };
        elements.push(tracked);
        return {
          get volume() {
            return tracked.volume;
          },
          set volume(value: number) {
            tracked.volume = value;
          },
          get loop() {
            return tracked.loop;
          },
          set loop(value: boolean) {
            tracked.loop = value;
          },
          currentTime: 0,
          play: async () => undefined,
          pause: vi.fn(),
        };
      },
    });

    await port.unlock();
    expect(await port.playCue('uiConfirm')).toBe('played');
    expect(elements[0]).toEqual({
      source: '/assets/audio/ui-click-soft.wav',
      volume: 0.9 * 0.7,
      loop: false,
    });
    expect(await port.play('audio.ui.click.soft.v1')).toBe('cooldown');
    now += 100;
    muted = true;
    expect(await port.play('audio.ui.click.soft.v1')).toBe('disabled');
  });

  it('stops active one-shots and degrades silently on playback rejection', async () => {
    const pause = vi.fn();
    const port = new BrowserCampaignAudioPort({
      settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
      resumeAudio: async () => undefined,
      createElement: () => ({
        volume: 0,
        loop: false,
        currentTime: 0,
        play: async () => undefined,
        pause,
      }),
    });
    await port.unlock();

    expect(await port.play('audio.narrative.hoof.1.v1')).toBe('played');
    expect(await port.play('audio.narrative.hoof.1.v1')).toBe('cooldown');
    port.stop('audio.narrative.hoof.1.v1');
    expect(pause).toHaveBeenCalledOnce();

    const unavailable = new BrowserCampaignAudioPort({
      settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
      resumeAudio: async () => undefined,
      createElement: () => ({
        volume: 0,
        loop: false,
        currentTime: 0,
        play: async () => Promise.reject(new Error('decode failed')),
        pause: vi.fn(),
      }),
    });
    await unavailable.unlock();
    expect(await unavailable.play('audio.intel.received.v1')).toBe('unavailable');
  });

  it('fades finite ambience when a new scene bed or dominant event takes over', async () => {
    vi.useFakeTimers();
    try {
      const elements: Array<{
        source: string;
        volume: number;
        currentTime: number;
        pause: ReturnType<typeof vi.fn>;
      }> = [];
      const port = new BrowserCampaignAudioPort({
        settings: () => DEFAULT_CAMPAIGN_AUDIO_SETTINGS,
        resumeAudio: async () => undefined,
        createElement: (source) => {
          const element = { source, volume: 0, currentTime: 0, pause: vi.fn() };
          elements.push(element);
          return {
            get volume() {
              return element.volume;
            },
            set volume(value: number) {
              element.volume = value;
            },
            loop: false,
            get currentTime() {
              return element.currentTime;
            },
            set currentTime(value: number) {
              element.currentTime = value;
            },
            play: async () => undefined,
            pause: element.pause,
          };
        },
      });

      await port.playCue('ambienceMountainCamp');
      await vi.advanceTimersByTimeAsync(400);
      expect(elements[0]?.volume).toBeGreaterThan(0);

      await port.playCue('ambienceCottage');
      await vi.advanceTimersByTimeAsync(500);
      expect(elements[0]?.pause).toHaveBeenCalledOnce();
      expect(elements[0]?.currentTime).toBe(0);
      expect(elements[1]?.volume).toBeGreaterThan(0);

      await port.playCue('intelReceived');
      await vi.advanceTimersByTimeAsync(350);
      expect(elements[1]?.pause).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
