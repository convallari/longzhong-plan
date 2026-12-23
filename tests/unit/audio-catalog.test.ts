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
import { campaignMusicForView } from '../../apps/game-web/src/audio/campaign-music.js';

const CURATED_AUDIO_SOURCES: Readonly<Record<string, string>> = {
  'achievement-unlock.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/08功业解锁.wav',
  'ambience-cottage.wav': 'materials/audio/generated/2026-08-31_full-coverage/ambience-cottage.wav',
  'ambience-mountain-camp.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/battle-ambience-mountain-camp-01.wav',
  'ambience-night-camp-1.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/battle-ambience-night-camp-01.wav',
  'ambience-night-camp-2.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/battle-ambience-night-camp-02.wav',
  'ambience-command-tent.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ambience-command-tent.wav',
  'ambience-cottage-road.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ambience-cottage-road.wav',
  'ambience-departure-road.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ambience-departure-road.wav',
  'ambience-xinye-camp.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ambience-xinye-camp.wav',
  'ambience-xinye-residence.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ambience-xinye-residence.wav',
  'book-open.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/04打开书卷2.wav',
  'book-page-light.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/07翻开人物志04.wav',
  'character-open-jade.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/07翻开人物志-玉佩轻响.wav',
  'command-confirmed.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/02重大选择-鼓点1.wav',
  'growth-advance.wav': 'materials/audio/generated/2026-08-31_full-coverage/growth-advance.wav',
  'growth-cost.wav': 'materials/audio/generated/2026-08-31_full-coverage/growth-cost.wav',
  'intel-received.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/06获得军情.wav',
  'journal-unlock.wav': 'materials/audio/generated/2026-08-31_full-coverage/journal-unlock.wav',
  'judgment-favorable.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/09判断有利.wav',
  'judgment-unfavorable.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/10判断不利.wav',
  'music-act1-watchful.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act1-watchful.wav',
  'music-act2-farewell.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act2-farewell.wav',
  'music-act3-seeking.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act3-seeking.wav',
  'music-act4-cottage.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act4-cottage.wav',
  'music-act5-command.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act5-command.wav',
  'music-act6-bowang.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-act6-bowang.wav',
  'music-cover-scroll.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-cover-scroll.wav',
  'music-epilogue-ink.wav':
    'materials/audio/generated/2026-08-31_continuous-music/music-epilogue-ink.wav',
  'record-brush.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/05保存-毛笔收峰.wav',
  'record-delete.wav': 'materials/audio/generated/2026-08-31_full-coverage/record-delete.wav',
  'record-load.wav': 'materials/audio/generated/2026-08-31_full-coverage/record-load.wav',
  'response-complete.wav':
    'materials/audio/generated/2026-08-31_full-coverage/response-complete.wav',
  'scene-curtain-wind.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/scene-curtain-wind-01.wav',
  'tension-choice-1.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/battle-event-choice-tension-01.wav',
  'tension-choice-2.wav':
    'materials/audio/deliveries/2026-08-28_sfx-delivery/battle-event-choice-tension-02.wav',
  'transition-important.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/12重要场景转场1.wav',
  'transition-wind.wav':
    'materials/audio/deliveries/2026-08-07_sfx-delivery/11普通场景转场-风声.wav',
  'transition-act1-to-act2.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/transition-act1-to-act2.wav',
  'transition-act2-to-act3.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/transition-act2-to-act3.wav',
  'transition-act3-to-act4.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/transition-act3-to-act4.wav',
  'transition-act4-to-act5.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/transition-act4-to-act5.wav',
  'transition-act5-to-act6.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/transition-act5-to-act6.wav',
  'ui-action-start.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ui-action-start.wav',
  'ui-cancel-soft.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ui-cancel-soft.wav',
  'ui-click-soft.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/01按钮.wav',
  'ui-click-wood.wav': 'materials/audio/deliveries/2026-08-07_sfx-delivery/01按钮木片声.wav',
  'ui-modal-open.wav': 'materials/audio/generated/2026-08-31_perceptual-coverage/ui-modal-open.wav',
  'ui-paper-tab.wav': 'materials/audio/generated/2026-08-31_perceptual-coverage/ui-paper-tab.wav',
  'ui-record-select.wav':
    'materials/audio/generated/2026-08-31_perceptual-coverage/ui-record-select.wav',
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
  'narrative-battle-signal.wav':
    'materials/audio/generated/2026-08-31_full-coverage/narrative-battle-signal.wav',
  'narrative-fire-assault.wav':
    'materials/audio/generated/2026-08-31_full-coverage/narrative-fire-assault.wav',
  'narrative-tactical-map.wav':
    'materials/audio/generated/2026-08-31_full-coverage/narrative-tactical-map.wav',
  'narrative-victory-sequence.wav':
    'materials/audio/generated/2026-08-31_full-coverage/narrative-victory-sequence.wav',
  'narrative-wake-rustle.wav':
    'materials/audio/generated/2026-08-31_full-coverage/narrative-wake-rustle.wav',
  'ui-error-soft.wav': 'materials/audio/generated/2026-08-31_full-coverage/ui-error-soft.wav',
  'ui-pause.wav': 'materials/audio/generated/2026-08-31_full-coverage/ui-pause.wav',
  'ui-recovered.wav': 'materials/audio/generated/2026-08-31_full-coverage/ui-recovered.wav',
  'ui-resume.wav': 'materials/audio/generated/2026-08-31_full-coverage/ui-resume.wav',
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

function pcm16LoopMetadata(path: string): {
  readonly durationSeconds: number;
  readonly seamDelta: number;
} {
  const wav = readFileSync(path);
  const channels = wav.readUInt16LE(22);
  const sampleRate = wav.readUInt32LE(24);
  const bitsPerSample = wav.readUInt16LE(34);
  const dataSize = wav.readUInt32LE(40);
  if (wav.readUInt16LE(20) !== 1 || bitsPerSample !== 16 || channels !== 2) {
    throw new TypeError(`Expected stereo PCM16 WAV: ${path}`);
  }
  const firstLeft = wav.readInt16LE(44);
  const firstRight = wav.readInt16LE(46);
  const lastFrame = 44 + dataSize - channels * 2;
  const lastLeft = wav.readInt16LE(lastFrame);
  const lastRight = wav.readInt16LE(lastFrame + 2);
  return {
    durationSeconds: dataSize / (sampleRate * channels * 2),
    seamDelta: Math.max(Math.abs(firstLeft - lastLeft), Math.abs(firstRight - lastRight)) / 32_768,
  };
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

    expect(CAMPAIGN_AUDIO_CATALOG).toHaveLength(66);
    expect(new Set(ids).size).toBe(66);
    expect(new Set(files).size).toBe(66);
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
});

describe('campaign audio runtime files', () => {
  it('keeps the recorded colleague and generated-source hashes exact', () => {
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

  const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
  const processing = runtimeAudioProcessing();
  it('lists every runtime WAV exactly once in the processing manifest', () => {
    expect(Object.keys(CURATED_AUDIO_SOURCES).sort()).toEqual(readdirSync(runtimeDirectory).sort());
    expect(processing.map(({ runtimeFile }) => runtimeFile).sort()).toEqual(
      Object.keys(CURATED_AUDIO_SOURCES).sort(),
    );
  });

  it.each(processing)(
    'traces $runtimeFile to its archived delivery and declared gain transform',
    ({ runtimeFile, sourceFile, gainDb }) => {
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
      expect(runtimePeak, runtimeFile).toBeLessThan(32_767);
    },
  );

  it('matches the public runtime directory and excludes macOS sidecars', () => {
    const audioDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    const files = readdirSync(audioDirectory).sort();
    const registeredFiles = CAMPAIGN_AUDIO_CATALOG.map((entry) => entry.fileName).sort();

    expect(files).toEqual(registeredFiles);
    expect(files.some((file) => file === '.DS_Store' || file.startsWith('._'))).toBe(false);
    expect(files.every((file) => file.endsWith('.wav'))).toBe(true);
    expect(files.every((file) => statSync(resolve(audioDirectory, file)).size > 1_000)).toBe(true);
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

  it('ships each continuous music cue as a quiet-seam 24-second stereo loop', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    for (const entry of CAMPAIGN_AUDIO_CATALOG.filter(({ usage }) => usage === 'music')) {
      const metadata = pcm16LoopMetadata(resolve(runtimeDirectory, entry.fileName));
      expect(metadata.durationSeconds, entry.fileName).toBe(24);
      expect(metadata.seamDelta, entry.fileName).toBeLessThan(0.004);
    }
  });

  it('keeps active short-sound energy audible at a 70% channel setting', () => {
    const runtimeDirectory = resolve(process.cwd(), 'apps/game-web/public/assets/audio');
    const audibleMusicVolume = 0.7;
    for (const entry of CAMPAIGN_AUDIO_CATALOG) {
      const activeRms = pcm16ActiveRms(resolve(runtimeDirectory, entry.fileName));
      // 背景音乐在默认设置中关闭（musicVolume = 0）；音乐条目用显式 70% 音量验证玩家开启后的可闻能量。
      const channelVolume =
        entry.usage === 'music'
          ? audibleMusicVolume
          : DEFAULT_CAMPAIGN_AUDIO_SETTINGS.effectsVolume;
      const effectiveRms = activeRms * entry.volume * channelVolume;
      const effectiveDb = 20 * Math.log10(effectiveRms);
      const minimumDb =
        entry.usage === 'music' || entry.usage === 'ambience'
          ? -36
          : entry.usage === 'scene-transition' || entry.usage === 'ui-secondary'
            ? -32
            : -27;
      expect(effectiveDb, entry.fileName).toBeGreaterThanOrEqual(minimumDb);
    }
  });
});

describe('campaign audio routing', () => {
  it('maps the cover, all six stable acts, and the completed biography to continuous music', () => {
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
      expect(productionSource, cue).toMatch(new RegExp(`['"]${cue}['"]`));
    }
  });
});
