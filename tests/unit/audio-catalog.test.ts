import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CAMPAIGN_AUDIO_CATALOG } from '../../apps/game-web/src/audio/audio-catalog.js';
import { DEFAULT_CAMPAIGN_AUDIO_SETTINGS } from '../../apps/game-web/src/audio/audio-settings.js';
import {
  CAMPAIGN_AUDIO_CUES,
  resolveCampaignAudioCue,
} from '../../apps/game-web/src/audio/audio-cues.js';
import { campaignMusicForView } from '../../apps/game-web/src/audio/campaign-music.js';

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
const replacementBatch = 'materials/audio/generated/2026-12-23_ai-replacement-candidates';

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

function recordedAudioHashes(readmePath: string): ReadonlyMap<string, string> {
  const entries = readFileSync(resolve(process.cwd(), readmePath), 'utf8')
    .split(/\r?\n/u)
    .map((line) => line.split('|').map((field) => field.trim()))
    .flatMap((fields) => {
      const fileName = fields[1]?.match(/^`(.+\.wav)`$/u)?.[1];
      const hash = fields.find((field) => /^`[a-f0-9]{64}`$/u.test(field))?.slice(1, -1);
      return fileName === undefined || hash === undefined ? [] : [[fileName, hash] as const];
    });
  return new Map(entries);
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
  it('registers only curated runtime files with stable unique IDs', () => {
    const ids = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.id);
    const files = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName);

    expect(CAMPAIGN_AUDIO_CATALOG).toHaveLength(66);
    expect(new Set(ids).size).toBe(66);
    expect(new Set(files).size).toBe(66);
    expect(ids.every((id) => /^audio\.[a-z0-9.-]+\.v1$/u.test(id))).toBe(true);
  });

  it('keeps rain and the clipped character cue out of page and character routing', () => {
    expect(readdirSync(runtimeDirectory)).not.toContain('book-page.wav');
    expect(readdirSync(runtimeDirectory)).not.toContain('character-open-jade-combo.wav');
    expect(CAMPAIGN_AUDIO_CUES.pageTurn).toEqual(['audio.book.page.light.v1']);
    expect(CAMPAIGN_AUDIO_CUES.characterRecordOpen).not.toContain(
      'audio.character.open.jade-combo.v1',
    );
  });

  it('keeps page turns as light paper motion without a low-frequency thump', () => {
    const [pageTurnId] = CAMPAIGN_AUDIO_CUES.pageTurn;
    const pageTurn = CAMPAIGN_AUDIO_CATALOG.find(({ id }) => id === pageTurnId);

    expect(pageTurn?.fileName).toBe('book-page-light.wav');
    if (pageTurn === undefined) throw new TypeError('Page-turn audio cue is not registered.');
    expect(pcm16LowPassRmsRatio(resolve(runtimeDirectory, pageTurn.fileName))).toBeLessThan(0.5);
  });
});

describe('campaign audio runtime files', () => {
  it('keeps the archived source-batch hashes exact', () => {
    const batches = [
      'materials/audio/deliveries/2026-08-28_sfx-delivery',
      'materials/audio/generated/2026-08-31_full-coverage',
      'materials/audio/generated/2026-08-31_perceptual-coverage',
      'materials/audio/generated/2026-08-31_continuous-music',
    ];
    for (const directory of batches) {
      const hashes = recordedAudioHashes(`${directory}/README.md`);
      const wavFiles = readdirSync(resolve(process.cwd(), directory)).filter((file) =>
        file.endsWith('.wav'),
      );
      expect([...hashes.keys()].sort(), directory).toEqual(wavFiles.sort());
      for (const [fileName, expectedHash] of hashes) {
        expect(sha256(resolve(process.cwd(), directory, fileName)), fileName).toBe(expectedHash);
      }
    }
  });

  const processing = runtimeAudioProcessing();

  it('lists every runtime file exactly once in the processing manifest', () => {
    const runtimeFiles = readdirSync(runtimeDirectory).sort();
    expect(processing.map(({ runtimeFile }) => runtimeFile).sort()).toEqual(runtimeFiles);
    expect(processing.map(({ runtimeFile }) => runtimeFile).sort()).toEqual(
      CAMPAIGN_AUDIO_CATALOG.map(({ fileName }) => fileName).sort(),
    );
  });

  it('traces every shipped file to an existing 2026-12-23 replacement master', () => {
    for (const entry of processing) {
      expect(Number.isFinite(entry.gainDb), entry.runtimeFile).toBe(true);
      expect(entry.sourceFile.startsWith(`${replacementBatch}/`), entry.sourceFile).toBe(true);
      expect(existsSync(resolve(process.cwd(), entry.sourceFile)), entry.sourceFile).toBe(true);
      expect(existsSync(resolve(runtimeDirectory, entry.runtimeFile)), entry.runtimeFile).toBe(
        true,
      );
      expect(
        statSync(resolve(runtimeDirectory, entry.runtimeFile)).size,
        entry.runtimeFile,
      ).toBeGreaterThan(1_000);
    }
  });

  it('uses solid UI taps for buttons and reserves paper rustle for real page turns', () => {
    const sourceByRuntimeFile = new Map(
      processing.map((entry) => [entry.runtimeFile, entry.sourceFile]),
    );
    const expectedButtonMasters: Readonly<Record<string, string>> = {
      'ui-click-soft.wav': 'sfx-ui-wood-tap.wav',
      'ui-paper-tab.wav': 'sfx-ui-wood-tap.wav',
      'ui-record-select.wav': 'sfx-ui-wood-tap.wav',
      'ui-resume.wav': 'sfx-ui-wood-tap.wav',
      'ui-cancel-soft.wav': 'sfx-ui-wood-dismiss.wav',
      'record-delete.wav': 'sfx-ui-wood-dismiss.wav',
    };

    for (const [runtimeFile, masterFile] of Object.entries(expectedButtonMasters)) {
      expect(sourceByRuntimeFile.get(runtimeFile), runtimeFile).toContain(masterFile);
    }
    expect(sourceByRuntimeFile.get('book-page-light.wav')).toContain('sfx-book-page-light.wav');
  });

  it('matches the public runtime directory and excludes macOS sidecars', () => {
    const files = readdirSync(runtimeDirectory).sort();
    const registeredFiles = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName).sort();

    expect(files).toEqual(registeredFiles);
    expect(files.some((file) => file === '.DS_Store' || file.startsWith('._'))).toBe(false);
  });

  it('uses compressed long music and PCM WAV for short sound effects', () => {
    for (const entry of CAMPAIGN_AUDIO_CATALOG) {
      const filePath = resolve(runtimeDirectory, entry.fileName);
      if (entry.usage === 'music') {
        expect(entry.fileName.endsWith('.m4a'), entry.fileName).toBe(true);
        expect(statSync(filePath).size, entry.fileName).toBeGreaterThan(500_000);
      } else {
        expect(entry.fileName.endsWith('.wav'), entry.fileName).toBe(true);
      }
    }
  });
});

describe('campaign audio mixing contracts', () => {
  it('records volume, cooldown, loop, usage, and silent degradation for every item', () => {
    for (const entry of CAMPAIGN_AUDIO_CATALOG) {
      expect(entry.volume).toBeGreaterThan(0);
      expect(entry.volume).toBeLessThanOrEqual(1);
      expect(entry.cooldownMs).toBeGreaterThanOrEqual(0);
      expect(entry.fallback).toBe('silent');
      expect(entry.usage.length).toBeGreaterThan(0);
    }
    const music = CAMPAIGN_AUDIO_CATALOG.filter((entry) => entry.usage === 'music');
    expect(music).toHaveLength(8);
    expect(music.every((entry) => entry.loop && entry.cooldownMs === 0)).toBe(true);
    expect(
      CAMPAIGN_AUDIO_CATALOG.filter((entry) => entry.usage !== 'music').every(
        (entry) => !entry.loop,
      ),
    ).toBe(true);
  });

  it('keeps active PCM sound-effect energy audible at default effect volume', () => {
    for (const entry of CAMPAIGN_AUDIO_CATALOG.filter(({ usage }) => usage !== 'music')) {
      const activeRms = pcm16ActiveRms(resolve(runtimeDirectory, entry.fileName));
      const effectiveRms = activeRms * entry.volume * DEFAULT_CAMPAIGN_AUDIO_SETTINGS.effectsVolume;
      const effectiveDb = 20 * Math.log10(effectiveRms);
      const quietInteraction =
        entry.usage === 'ui-secondary' || entry.usage === 'ui-book' || entry.usage === 'record';
      const minimumDb =
        entry.usage === 'ambience'
          ? -38
          : entry.usage === 'scene-transition' || quietInteraction
            ? -33
            : -30;
      expect(effectiveDb, entry.fileName).toBeGreaterThanOrEqual(minimumDb);
    }
  });
});

describe('campaign audio routing', () => {
  it('maps the cover, all six stable acts, and the completed biography to music', () => {
    expect(campaignMusicForView(null)).toBe('musicCover');
    const acts = [
      ['act1.xinye-trial', 'musicAct1'],
      ['act2.xushu-departure', 'musicAct2'],
      ['act3.two-visits', 'musicAct3'],
      ['act4.third-visit', 'musicAct4'],
      ['act5.new-command', 'musicAct5'],
      ['act6.bowang', 'musicAct6'],
    ] as const;
    for (const [actId, cue] of acts) {
      expect(campaignMusicForView({ act: { actId }, biography: { status: 'pending' } })).toBe(cue);
    }
    expect(
      campaignMusicForView({
        act: { actId: 'act6.bowang' },
        biography: { status: 'ready' },
      }),
    ).toBe('musicEpilogue');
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

  it('keeps every semantic cue reachable from production UI or committed world transitions', () => {
    const productionSource = [
      'apps/game-web/src/app.tsx',
      'apps/game-web/src/act-transition-cutscene-data.ts',
      'apps/game-web/src/components/book-drawers.tsx',
      'apps/game-web/src/components/original-text-drawer.tsx',
      'apps/game-web/src/components/system-drawer.tsx',
      'apps/game-web/src/use-act3-world-session.ts',
      'apps/game-web/src/world-session-audio.ts',
      'apps/game-web/src/audio/campaign-audio-transition.ts',
      'apps/game-web/src/audio/campaign-music.ts',
    ]
      .map((path) => readFileSync(resolve(process.cwd(), path), 'utf8'))
      .join('\n');

    for (const cue of Object.keys(CAMPAIGN_AUDIO_CUES)) {
      expect(productionSource, cue).toMatch(new RegExp(`['"]${cue}['"]`, 'u'));
    }
  });
});
