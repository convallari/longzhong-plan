import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
} from '../../apps/game-web/src/audio';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';
import { isCurrentWorldSessionModel } from '../../apps/game-web/src/use-campaign-world-session';
import { testSession } from './support/game-web-world-session-support';

describe('world session runtime compatibility', () => {
  it('rejects a retained pre-music model before its missing settings reach the UI', () => {
    const legacyModel = {
      getSnapshot: () => ({
        audioSettings: { enabled: true, effectsVolume: 0.7, muted: false },
      }),
    } as unknown as Act3WorldSessionModel;
    const invalidVolumeModel = {
      setMusicVolume: () => undefined,
      getSnapshot: () => ({
        audioSettings: { enabled: true, effectsVolume: 0.7, musicVolume: Number.NaN, muted: false },
      }),
    } as unknown as Act3WorldSessionModel;

    expect(isCurrentWorldSessionModel(legacyModel)).toBe(false);
    expect(isCurrentWorldSessionModel(invalidVolumeModel)).toBe(false);
  });

  it('keeps a current model with a finite music volume', () => {
    const currentModel = {
      setMusicVolume: () => undefined,
      getSnapshot: () => ({
        audioSettings: { enabled: true, effectsVolume: 0.7, musicVolume: 0.5, muted: false },
      }),
    } as unknown as Act3WorldSessionModel;

    expect(isCurrentWorldSessionModel(currentModel)).toBe(true);
  });
});

describe('world session audio availability', () => {
  it('keeps audio settings and playback available when the world writer lock is busy', async () => {
    const stored = new Map<string, string>();
    const playedSources: string[] = [];
    const settingsStore = new CampaignAudioSettingsStore({
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    });
    settingsStore.setMusicVolume(0.5);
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

    session.playAudioCue('commandConfirmed');
    expect(playedSources).toContain('/assets/audio/music-cover-scroll.wav');
    expect(playedSources).toContain('/assets/audio/command-confirmed.wav');

    session.setEffectsVolume(0.9);
    expect(session.getSnapshot().audioSettings.effectsVolume).toBe(0.9);
    session.setMusicVolume(0.3);
    expect(session.getSnapshot().audioSettings.musicVolume).toBe(0.3);
    session.setAudioMuted(true);
    expect(session.getSnapshot().audioSettings.muted).toBe(true);
  });

  it('plays entry, system-state, load, and record-management feedback on real session actions', async () => {
    const { session, playedAudioSources } = testSession();
    await session.boot();
    await session.startNew();
    const activeSlotId = session.getSnapshot().activeSlotId;

    expect(activeSlotId).not.toBeNull();
    expect(playedAudioSources).toContain('/assets/audio/ui-action-start.wav');
    expect(playedAudioSources).toContain('/assets/audio/book-open.wav');
    expect(await session.deleteSlot({ kind: 'world-v8', slotId: activeSlotId! })).toBe(false);
    expect(playedAudioSources).toContain('/assets/audio/ui-error-soft.wav');

    expect(await session.pause()).toBe(true);
    expect(playedAudioSources).toContain('/assets/audio/ui-pause.wav');
    expect(await session.resume()).toBe(true);
    expect(playedAudioSources).toContain('/assets/audio/ui-resume.wav');

    expect(await session.returnToDirectory()).toBe(true);
    expect(await session.load(activeSlotId!)).toBe(true);
    expect(playedAudioSources).toContain('/assets/audio/ui-record-select.wav');
    expect(playedAudioSources).toContain('/assets/audio/record-load.wav');

    expect(await session.returnToDirectory()).toBe(true);
    expect(await session.deleteSlot({ kind: 'world-v8', slotId: activeSlotId! })).toBe(true);
    expect(playedAudioSources).toContain('/assets/audio/record-delete.wav');
    await session.close();
  });

  it('keeps an idle autonomous tick silent when no AI response evolved', async () => {
    const { session, playedAudioSources } = testSession();
    await session.boot();
    await session.startNew();
    playedAudioSources.splice(0);

    expect(await session.tick(1_000)).toBe(true);
    expect(playedAudioSources).not.toContain('/assets/audio/response-complete.wav');
    await session.close();
  });
});

describe('world session continuous music', () => {
  it('switches from cover music to the current act and preserves music while pausing', async () => {
    const { session, playedAudioSources } = testSession();
    session.setMusicVolume(0.5);
    await session.boot();
    session.unlockAudio();
    expect(playedAudioSources).toContain('/assets/audio/music-cover-scroll.wav');

    await session.startNew();
    expect(playedAudioSources).toContain('/assets/audio/music-act3-seeking.wav');

    await session.pause();
    const source = readFileSync(
      resolve(process.cwd(), 'apps/game-web/src/use-act3-world-session.ts'),
      'utf8',
    );
    expect(source).toContain('sessionAudio.stopEffects(this.audio)');
    await session.close();
  });
});
