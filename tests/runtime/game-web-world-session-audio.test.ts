import { describe, expect, it, vi } from 'vitest';

import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
} from '../../apps/game-web/src/audio';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';

describe('world session audio availability', () => {
  it('keeps audio settings and playback available when the world writer lock is busy', async () => {
    const stored = new Map<string, string>();
    const playedSources: string[] = [];
    const settingsStore = new CampaignAudioSettingsStore({
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    });
    const audioPort = new BrowserCampaignAudioPort({
      settings: () => settingsStore.read(),
      resumeAudio: async () => undefined,
      createElement: (source) => ({
        volume: 0,
        loop: false,
        currentTime: 0,
        play: async () => {
          playedSources.push(source);
        },
        pause: vi.fn(),
      }),
    });
    const target = {
      setTimeout: () => 1,
      clearTimeout: () => undefined,
      setInterval: globalThis.setInterval,
      clearInterval: globalThis.clearInterval,
    } as unknown as Window;
    const session = new Act3WorldSessionModel(
      target,
      async () => ({ status: 'busy' }),
      async () => undefined,
      { audioPort, audioSettingsStore: settingsStore },
    );

    await session.boot();
    expect(session.getSnapshot().phase).toBe('blocked');

    session.unlockAudio();
    session.playAudioCue('commandConfirmed');
    expect(playedSources).toContain('/assets/audio/command-confirmed.wav');

    session.setEffectsVolume(0.9);
    expect(session.getSnapshot().audioSettings.effectsVolume).toBe(0.9);
    session.setAudioMuted(true);
    expect(session.getSnapshot().audioSettings.muted).toBe(true);
  });
});
