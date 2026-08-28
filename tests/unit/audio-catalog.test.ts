import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CAMPAIGN_AUDIO_CATALOG } from '../../apps/game-web/src/audio/audio-catalog.js';
import {
  CAMPAIGN_AUDIO_CUES,
  resolveCampaignAudioCue,
} from '../../apps/game-web/src/audio/audio-cues.js';

const CURATED_AUDIO_SOURCES: Readonly<Record<string, string>> = {
  'achievement-unlock.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/08功业解锁.wav',
  'book-open.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/04打开书卷2.wav',
  'book-page-heavy.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/03翻书-沉重.wav',
  'character-open-jade.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/07翻开人物志-玉佩轻响.wav',
  'command-confirmed.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/02重大选择-鼓点1.wav',
  'intel-received.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/06获得军情.wav',
  'judgment-favorable.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/09判断有利.wav',
  'judgment-unfavorable.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/10判断不利.wav',
  'record-brush.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/05保存-毛笔收峰.wav',
  'transition-important.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/12重要场景转场1.wav',
  'transition-wind.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/11普通场景转场-风声.wav',
  'ui-click-soft.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/01按钮.wav',
  'narrative-hoof-1.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-step-hoof-01.wav',
  'narrative-impact-standard-2.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-impact-standard-02.wav',
  'narrative-progress-1.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-event-progress-01.wav',
  'narrative-ranged-1.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-attack-ranged-01.wav',
  'narrative-thrust-2.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-attack-thrust-02.wav',
};

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

function pcm16Peak(path: string): number {
  const wav = readFileSync(path);
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      let peak = 0;
      for (let sample = offset + 8; sample + 1 < offset + 8 + chunkSize; sample += 2) {
        peak = Math.max(peak, Math.abs(wav.readInt16LE(sample)));
      }
      return peak;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new TypeError(`WAV data chunk is missing: ${path}`);
}

describe('campaign audio catalog', () => {
  it('registers only the curated runtime WAV files with stable unique IDs', () => {
    const ids = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);
    const files = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName);

    expect(CAMPAIGN_AUDIO_CATALOG).toHaveLength(17);
    expect(new Set(ids).size).toBe(17);
    expect(new Set(files).size).toBe(17);
    expect(ids.every((id) => /^audio\.[a-z0-9.-]+\.v1$/.test(id))).toBe(true);
  });

  it('keeps rain and the clipped character cue out of page and character routing', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');

    expect(readdirSync(runtimeDirectory)).not.toContain('book-page.wav');
    expect(readdirSync(runtimeDirectory)).not.toContain('character-open-jade-combo.wav');
    expect(CAMPAIGN_AUDIO_CUES.pageTurn).toEqual(['audio.book.page.heavy.v1']);
    expect(CAMPAIGN_AUDIO_CUES.characterRecordOpen).not.toContain(
      'audio.character.open.jade-combo.v1',
    );
  });

  it('matches every runtime copy to its archived delivery and excludes full-scale PCM', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    expect(Object.keys(CURATED_AUDIO_SOURCES).sort()).toEqual(readdirSync(runtimeDirectory).sort());

    for (const [runtimeFile, sourceFile] of Object.entries(CURATED_AUDIO_SOURCES)) {
      const runtimePath = resolve(runtimeDirectory, runtimeFile);
      expect(sha256(runtimePath), runtimeFile).toBe(sha256(resolve(process.cwd(), sourceFile)));
      expect(pcm16Peak(runtimePath), runtimeFile).toBeLessThan(32_767);
    }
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

  it('routes every curated runtime asset through explicit semantics without display-text inference', () => {
    const routedIds = Object.values(CAMPAIGN_AUDIO_CUES).flat();
    const registeredIds = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);

    expect([...routedIds].sort()).toEqual([...registeredIds].sort());
    expect(resolveCampaignAudioCue('narrativeHoof', 5)).toBe('audio.narrative.hoof.1.v1');
    expect(resolveCampaignAudioCue('sceneTransitionWind', Number.NaN)).toBe(
      'audio.transition.wind.v1',
    );
  });
});
