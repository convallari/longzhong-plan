import { describe, expect, it, vi } from 'vitest';

import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
} from '../../apps/game-web/src/audio';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';
import { testSession } from './support/game-web-world-session-support';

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

    session.playAudioCue('commandConfirmed');
    expect(playedSources).toContain('/assets/audio/command-confirmed.wav');

    session.setEffectsVolume(0.9);
    expect(session.getSnapshot().audioSettings.effectsVolume).toBe(0.9);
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
