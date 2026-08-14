import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CAMPAIGN_AUDIO_CATALOG } from '../../apps/game-web/src/audio/audio-catalog.js';
import {
  CAMPAIGN_AUDIO_CUES,
  resolveCampaignAudioCue,
} from '../../apps/game-web/src/audio/audio-cues.js';

describe('campaign audio catalog', () => {
  it('registers exactly the 36 accepted WAV files with stable unique IDs', () => {
    const ids = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);
    const files = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName);

    expect(CAMPAIGN_AUDIO_CATALOG).toHaveLength(36);
    expect(new Set(ids).size).toBe(36);
    expect(new Set(files).size).toBe(36);
    expect(ids.every((id) => /^audio\.[a-z0-9.-]+\.v1$/.test(id))).toBe(true);
  });

  it('matches the public runtime directory and excludes macOS sidecars', () => {
    const audioDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    const files = readdirSync(audioDirectory).sort();
    const registeredFiles = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName).sort();

    expect(files).toEqual(registeredFiles);
    expect(files.some((file) => file === '.DS_Store' || file.startsWith('._'))).toBe(false);
    expect(files.every((file) => file.endsWith('.wav'))).toBe(true);
    expect(files.every((file) => statSync(resolve(audioDirectory, file)).size > 1_000)).toBe(true);
  });

  it('records volume, cooldown, loop, usage, and silent degradation for every item', () => {
    for (const entry of CAMPAIGN_AUDIO_CATALOG) {
      expect(entry.volume).toBeGreaterThan(0);
      expect(entry.volume).toBeLessThanOrEqual(1);
      expect(entry.cooldownMs).toBeGreaterThan(0);
      expect(entry.fallback).toBe('silent');
      expect(entry.usage.length).toBeGreaterThan(0);
    }
    expect(CAMPAIGN_AUDIO_CATALOG.filter((entry) => entry.loop)).toEqual([]);
  });

  it('routes every delivery through explicit semantics without display-text inference', () => {
    const routedIds = Object.values(CAMPAIGN_AUDIO_CUES).flat();
    const registeredIds = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);

    expect([...routedIds].sort()).toEqual([...registeredIds].sort());
    expect(resolveCampaignAudioCue('majorDecision', 5)).toBe('audio.decision.drum.2.v1');
    expect(resolveCampaignAudioCue('authoredRain', Number.NaN)).toBe('audio.weather.rain.1.v1');
  });
});
