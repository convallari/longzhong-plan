import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CAMPAIGN_AUDIO_CATALOG } from '../../apps/game-web/src/audio/audio-catalog.js';
import { DEFAULT_CAMPAIGN_AUDIO_SETTINGS } from '../../apps/game-web/src/audio/audio-settings.js';
import {
  CAMPAIGN_AUDIO_CUES,
  resolveCampaignAudioCue,
} from '../../apps/game-web/src/audio/audio-cues.js';

const CURATED_AUDIO_SOURCES: Readonly<Record<string, string>> = {
  'achievement-unlock.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/08功业解锁.wav',
  'book-open.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/04打开书卷2.wav',
  'book-page-light.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/07翻开人物志04.wav',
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
  'ui-click-wood.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/01按钮木片声.wav',
  'record-seal.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/05保存-印章落下.wav',
  'narrative-footstep-1.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-step-foot-01.wav',
  'narrative-hoof-4.wav':
    'materials/audio/deliveries/2026-08-17_sfx-delivery/battle-step-hoof-04.wav',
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

interface RuntimeAudioProcessingEntry {
  readonly runtimeFile: string;
  readonly sourceFile: string;
  readonly gainDb: number;
}

function runtimeAudioProcessing(): readonly RuntimeAudioProcessingEntry[] {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'tools/audio/runtime-audio-manifest.json'), 'utf8'),
  ) as readonly RuntimeAudioProcessingEntry[];
}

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

function pcm16ActiveRms(path: string): number {
  const wav = readFileSync(path);
  let offset = 12;
  let sampleRate = 48_000;
  let channels = 2;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ') {
      channels = wav.readUInt16LE(offset + 10);
      sampleRate = wav.readUInt32LE(offset + 12);
    }
    if (chunkId === 'data') {
      const samplesPerWindow = Math.max(channels, Math.round(sampleRate * 0.05) * channels);
      let maximumRms = 0;
      for (
        let windowStart = offset + 8;
        windowStart < offset + 8 + chunkSize;
        windowStart += samplesPerWindow * 2
      ) {
        let sumSquares = 0;
        let sampleCount = 0;
        const windowEnd = Math.min(offset + 8 + chunkSize, windowStart + samplesPerWindow * 2);
        for (let sample = windowStart; sample + 1 < windowEnd; sample += 2) {
          const value = wav.readInt16LE(sample) / 32_768;
          sumSquares += value * value;
          sampleCount += 1;
        }
        maximumRms = Math.max(maximumRms, Math.sqrt(sumSquares / Math.max(1, sampleCount)));
      }
      return maximumRms;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new TypeError(`WAV data chunk is missing: ${path}`);
}

function pcm16LowPassRmsRatio(path: string, cutoffHz = 180): number {
  const wav = readFileSync(path);
  let offset = 12;
  let sampleRate = 48_000;
  let channels = 2;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ') {
      const audioFormat = wav.readUInt16LE(offset + 8);
      channels = wav.readUInt16LE(offset + 10);
      sampleRate = wav.readUInt32LE(offset + 12);
      const bitsPerSample = wav.readUInt16LE(offset + 22);
      if (audioFormat !== 1 || bitsPerSample !== 16) {
        throw new TypeError(`Expected PCM16 WAV: ${path}`);
      }
    }
    if (chunkId === 'data') {
      const smoothing = 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate);
      let lowPassed = 0;
      let fullBandEnergy = 0;
      let lowBandEnergy = 0;
      for (
        let frame = offset + 8;
        frame + channels * 2 - 1 < offset + 8 + chunkSize;
        frame += channels * 2
      ) {
        let monoSample = 0;
        for (let channel = 0; channel < channels; channel += 1) {
          monoSample += wav.readInt16LE(frame + channel * 2) / 32_768;
        }
        monoSample /= channels;
        lowPassed += smoothing * (monoSample - lowPassed);
        fullBandEnergy += monoSample * monoSample;
        lowBandEnergy += lowPassed * lowPassed;
      }
      return Math.sqrt(lowBandEnergy / fullBandEnergy);
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new TypeError(`WAV data chunk is missing: ${path}`);
}

describe('campaign audio catalog', () => {
  it('registers only the curated runtime WAV files with stable unique IDs', () => {
    const ids = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);
    const files = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName);

    expect(CAMPAIGN_AUDIO_CATALOG).toHaveLength(21);
    expect(new Set(ids).size).toBe(21);
    expect(new Set(files).size).toBe(21);
    expect(ids.every((id) => /^audio\.[a-z0-9.-]+\.v1$/.test(id))).toBe(true);
  });

  it('keeps rain and the clipped character cue out of page and character routing', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');

    expect(readdirSync(runtimeDirectory)).not.toContain('book-page.wav');
    expect(readdirSync(runtimeDirectory)).not.toContain('character-open-jade-combo.wav');
    expect(CAMPAIGN_AUDIO_CUES.pageTurn).toEqual(['audio.book.page.light.v1']);
    expect(CAMPAIGN_AUDIO_CUES.characterRecordOpen).not.toContain(
      'audio.character.open.jade-combo.v1',
    );
  });

  it('keeps page turns as light paper motion without a low-frequency thump', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    const [pageTurnId] = CAMPAIGN_AUDIO_CUES.pageTurn;
    const pageTurn = CAMPAIGN_AUDIO_CATALOG.find(({ id }) => id === pageTurnId);

    expect(pageTurn?.fileName).toBe('book-page-light.wav');
    if (pageTurn === undefined) throw new TypeError('Page-turn audio cue is not registered.');
    expect(pcm16LowPassRmsRatio(resolve(runtimeDirectory, pageTurn.fileName))).toBeLessThan(0.5);
  });

  it('traces every runtime WAV to an archived delivery and a declared gain transform', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    expect(Object.keys(CURATED_AUDIO_SOURCES).sort()).toEqual(readdirSync(runtimeDirectory).sort());
    const processing = runtimeAudioProcessing();
    expect(processing.map(({ runtimeFile }) => runtimeFile).sort()).toEqual(
      Object.keys(CURATED_AUDIO_SOURCES).sort(),
    );

    for (const { runtimeFile, sourceFile, gainDb } of processing) {
      expect(sourceFile, runtimeFile).toBe(CURATED_AUDIO_SOURCES[runtimeFile]);
      const runtimePath = resolve(runtimeDirectory, runtimeFile);
      const sourcePath = resolve(process.cwd(), sourceFile);
      const sourcePeak = pcm16Peak(sourcePath);
      const runtimePeak = pcm16Peak(runtimePath);
      if (gainDb === 0) {
        expect(sha256(runtimePath), runtimeFile).toBe(sha256(sourcePath));
      } else {
        expect(sha256(runtimePath), runtimeFile).not.toBe(sha256(sourcePath));
        expect(runtimePeak / sourcePeak, runtimeFile).toBeCloseTo(10 ** (gainDb / 20), 3);
      }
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

  it('keeps active short-sound energy audible at the default 70% setting', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    for (const entry of CAMPAIGN_AUDIO_CATALOG) {
      const activeRms = pcm16ActiveRms(resolve(runtimeDirectory, entry.fileName));
      const effectiveRms = activeRms * entry.volume * DEFAULT_CAMPAIGN_AUDIO_SETTINGS.effectsVolume;
      const effectiveDb = 20 * Math.log10(effectiveRms);
      const minimumDb =
        entry.usage === 'scene-transition' || entry.usage === 'ui-secondary' ? -32 : -27;
      expect(effectiveDb, entry.fileName).toBeGreaterThanOrEqual(minimumDb);
    }
  });
});

describe('campaign audio routing', () => {
  it('routes every curated runtime asset through explicit semantics without display-text inference', () => {
    const routedIds = Object.values(CAMPAIGN_AUDIO_CUES).flat();
    const registeredIds = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);

    expect([...routedIds].sort()).toEqual([...registeredIds].sort());
    expect(resolveCampaignAudioCue('narrativeHoof', 5)).toBe('audio.narrative.hoof.1.v1');
    expect(resolveCampaignAudioCue('sceneTransitionWind', Number.NaN)).toBe(
      'audio.transition.wind.v1',
    );
  });

  it('keeps every semantic cue reachable from production UI or committed world transitions', () => {
    const productionSource = [
      'apps/game-web/src/app.tsx',
      'apps/game-web/src/components/system-drawer.tsx',
      'apps/game-web/src/use-act3-world-session.ts',
      'apps/game-web/src/audio/campaign-audio-transition.ts',
    ]
      .map((path) => readFileSync(resolve(process.cwd(), path), 'utf8'))
      .join('\n');

    for (const cue of Object.keys(CAMPAIGN_AUDIO_CUES)) {
      expect(productionSource, cue).toMatch(new RegExp(`['"]${cue}['"]`));
    }
  });
});
