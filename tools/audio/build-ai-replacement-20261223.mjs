import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const batchDirectory = 'materials/audio/generated/2026-12-23_ai-replacement-candidates';
const outputRoot = resolve(repositoryRoot, 'apps/game-web/public/assets/audio');
const manifestPath = resolve(repositoryRoot, 'tools/audio/runtime-audio-manifest.json');
const catalogPath = resolve(repositoryRoot, 'apps/game-web/src/audio/audio-catalog.ts');
const defaultEffectsVolume = 0.7;

const MUSIC_MASTERS = {
  'music-cover-scroll.m4a': 'bgm-cover-history-theme.m4a',
  'music-act1-watchful.m4a': 'bgm-act1-wartime-watch.m4a',
  'music-act2-farewell.m4a': 'bgm-act2-farewell.m4a',
  'music-act3-seeking.m4a': 'bgm-act3-seeking.m4a',
  'music-act4-cottage.m4a': 'bgm-act4-cottage.m4a',
  'music-act5-command.m4a': 'bgm-act5-command.m4a',
  'music-act6-bowang.m4a': 'bgm-act6-bowang.m4a',
  'music-epilogue-ink.m4a': 'bgm-epilogue-ink.m4a',
};

const SFX_MASTERS = {
  'ui-click-soft.wav': 'sfx-ui-wood-tap.wav',
  'ui-click-wood.wav': 'sfx-ui-status-wood.wav',
  'ui-error-soft.wav': 'sfx-ui-error-muted.wav',
  'ui-recovered.wav': 'sfx-success-warm.wav',
  'ui-pause.wav': 'sfx-ui-status-wood.wav',
  'ui-resume.wav': 'sfx-ui-wood-tap.wav',
  'ui-paper-tab.wav': 'sfx-ui-wood-tap.wav',
  'ui-modal-open.wav': 'sfx-book-open.wav',
  'ui-cancel-soft.wav': 'sfx-ui-wood-dismiss.wav',
  'ui-action-start.wav': 'sfx-ui-status-wood.wav',
  'ui-record-select.wav': 'sfx-ui-wood-tap.wav',
  'command-confirmed.wav': 'sfx-command-confirm.wav',
  'book-page-light.wav': 'sfx-book-page-light.wav',
  'book-open.wav': 'sfx-book-open.wav',
  'record-brush.wav': 'sfx-brush-write.wav',
  'record-seal.wav': 'sfx-seal-stamp.wav',
  'record-load.wav': 'sfx-book-open.wav',
  'record-delete.wav': 'sfx-ui-wood-dismiss.wav',
  'response-complete.wav': 'sfx-success-warm.wav',
  'growth-advance.wav': 'sfx-success-warm.wav',
  'growth-cost.wav': 'sfx-cost-muted.wav',
  'journal-unlock.wav': 'sfx-success-warm.wav',
  'intel-received.wav': 'foley-map.wav',
  'character-open-jade.wav': 'sfx-success-warm.wav',
  'achievement-unlock.wav': 'sfx-success-warm.wav',
  'judgment-favorable.wav': 'sfx-success-warm.wav',
  'judgment-unfavorable.wav': 'sfx-cost-muted.wav',
  'transition-wind.wav': 'sfx-transition-wind.wav',
  'transition-important.wav': 'sfx-tension-drone.wav',
  'tension-choice-1.wav': 'sfx-tension-drone.wav',
  'tension-choice-2.wav': 'sfx-tension-drone.wav',
  'transition-act1-to-act2.wav': 'ambience-road.wav',
  'transition-act2-to-act3.wav': 'sfx-transition-wind.wav',
  'transition-act3-to-act4.wav': 'ambience-courtyard.wav',
  'transition-act4-to-act5.wav': 'sfx-tension-drone.wav',
  'transition-act5-to-act6.wav': 'foley-horn.wav',
  'scene-curtain-wind.wav': 'sfx-transition-wind.wav',
  'ambience-mountain-camp.wav': 'ambience-camp.wav',
  'ambience-night-camp-1.wav': 'ambience-camp.wav',
  'ambience-night-camp-2.wav': 'ambience-camp.wav',
  'ambience-cottage.wav': 'ambience-courtyard.wav',
  'ambience-xinye-camp.wav': 'ambience-camp.wav',
  'ambience-departure-road.wav': 'ambience-road.wav',
  'ambience-xinye-residence.wav': 'ambience-courtyard.wav',
  'ambience-cottage-road.wav': 'ambience-road.wav',
  'ambience-command-tent.wav': 'ambience-camp.wav',
  'narrative-footstep-1.wav': 'foley-footsteps.wav',
  'narrative-hoof-1.wav': 'foley-hooves.wav',
  'narrative-hoof-4.wav': 'foley-hooves.wav',
  'narrative-ranged-1.wav': 'foley-arrow.wav',
  'narrative-thrust-2.wav': 'foley-melee.wav',
  'narrative-impact-standard-2.wav': 'foley-melee.wav',
  'narrative-progress-1.wav': 'foley-horn.wav',
  'narrative-wake-rustle.wav': 'foley-rustle.wav',
  'narrative-tactical-map.wav': 'foley-map.wav',
  'narrative-battle-signal.wav': 'foley-horn.wav',
  'narrative-fire-assault.wav': 'foley-fire.wav',
  'narrative-victory-sequence.wav': 'sfx-success-warm.wav',
};

function parseCatalog() {
  const source = readFileSync(catalogPath, 'utf8');
  const pattern =
    /asset\(\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*([\d.]+),\s*(\d+)(?:,\s*(true|false))?/gu;
  const entries = [];
  for (const match of source.matchAll(pattern)) {
    entries.push({
      id: match[1],
      fileName: match[2],
      usage: match[3],
      volume: Number(match[4]),
      cooldownMs: Number(match[5]),
      loop: match[6] === 'true',
    });
  }
  if (entries.length !== 66) throw new Error(`Expected 66 catalog entries, got ${entries.length}`);
  return entries;
}

function readPcm16(wav, sourceFile) {
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    const chunkData = offset + 8;
    if (chunkId === 'fmt ') {
      const format = wav.readUInt16LE(chunkData);
      const channels = wav.readUInt16LE(chunkData + 2);
      const sampleRate = wav.readUInt32LE(chunkData + 4);
      const bitsPerSample = wav.readUInt16LE(chunkData + 14);
      if (format !== 1 || bitsPerSample !== 16 || channels < 1) {
        throw new TypeError(`Expected PCM16 WAV: ${sourceFile}`);
      }
      var audioFormat = { channels, sampleRate };
    }
    if (chunkId === 'data') {
      if (!audioFormat) throw new TypeError(`Missing fmt chunk: ${sourceFile}`);
      return { ...audioFormat, dataOffset: chunkData, dataSize: chunkSize };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new TypeError(`Missing data chunk: ${sourceFile}`);
}

function pcmMetrics(samples) {
  let peak = 0;
  let sumSquares = 0;
  for (const sample of samples) {
    const value = sample / 32_768;
    peak = Math.max(peak, Math.abs(value));
    sumSquares += value * value;
  }
  const overallRms = Math.sqrt(sumSquares / Math.max(1, samples.length));
  return { peak, rms: Math.max(overallRms, 1e-6) };
}

function targetEffectiveDb(usage) {
  if (usage === 'ambience') return -27;
  if (usage === 'scene-transition' || usage === 'ui-secondary') return -25;
  return -22;
}

function fadeSamples(samples, channels, sampleRate, usage) {
  const fadeMs = usage === 'ambience' ? 280 : usage === 'scene-transition' ? 90 : 8;
  const fadeFrames = Math.min(
    Math.floor((sampleRate * fadeMs) / 1000),
    Math.floor(samples.length / channels / 2),
  );
  if (fadeFrames <= 0) return;
  for (let frame = 0; frame < fadeFrames; frame += 1) {
    const gain = frame / fadeFrames;
    for (let channel = 0; channel < channels; channel += 1) {
      const index = frame * channels + channel;
      samples[index] = Math.round(samples[index] * gain);
      const tailIndex = samples.length - (frame + 1) * channels + channel;
      samples[tailIndex] = Math.round(samples[tailIndex] * gain);
    }
  }
}

function encodeWav(samples, channels, sampleRate) {
  const dataSize = samples.length * 2;
  const output = Buffer.alloc(44 + dataSize);
  output.write('RIFF', 0, 'ascii');
  output.writeUInt32LE(36 + dataSize, 4);
  output.write('WAVE', 8, 'ascii');
  output.write('fmt ', 12, 'ascii');
  output.writeUInt32LE(16, 16);
  output.writeUInt16LE(1, 20);
  output.writeUInt16LE(channels, 22);
  output.writeUInt32LE(sampleRate, 24);
  output.writeUInt32LE(sampleRate * channels * 2, 28);
  output.writeUInt16LE(channels * 2, 32);
  output.writeUInt16LE(16, 34);
  output.write('data', 36, 'ascii');
  output.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < samples.length; index += 1) {
    output.writeInt16LE(samples[index], 44 + index * 2);
  }
  return output;
}

rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(outputRoot, { recursive: true });

const manifest = [];
const catalog = parseCatalog();
const usedSfxMasters = new Set();

for (const entry of catalog) {
  const outputPath = resolve(outputRoot, entry.fileName);
  mkdirSync(dirname(outputPath), { recursive: true });

  if (entry.usage === 'music') {
    const masterName = MUSIC_MASTERS[entry.fileName];
    if (!masterName) throw new Error(`Missing music master mapping: ${entry.fileName}`);
    const sourceRelative = `${batchDirectory}/${masterName}`;
    writeFileSync(outputPath, readFileSync(resolve(repositoryRoot, sourceRelative)));
    manifest.push({ runtimeFile: entry.fileName, sourceFile: sourceRelative, gainDb: 0 });
    continue;
  }

  const masterName = SFX_MASTERS[entry.fileName];
  if (!masterName) throw new Error(`Missing SFX master mapping: ${entry.fileName}`);
  usedSfxMasters.add(masterName);
  const sourceRelative = `${batchDirectory}/${masterName}`;
  const sourcePath = resolve(repositoryRoot, sourceRelative);
  const sourceWav = readFileSync(sourcePath);
  const format = readPcm16(sourceWav, sourceRelative);
  const samples = new Int16Array(
    sourceWav.buffer.slice(
      sourceWav.byteOffset + format.dataOffset,
      sourceWav.byteOffset + format.dataOffset + format.dataSize,
    ),
  );
  const metrics = pcmMetrics(samples);
  const preGainDb = 20 * Math.log10(metrics.rms * entry.volume * defaultEffectsVolume);
  const desiredGainDb = targetEffectiveDb(entry.usage) - preGainDb;
  const peakHeadroomDb = 20 * Math.log10(0.89 / Math.max(metrics.peak, 1e-6));
  const gainDb = Math.round(Math.min(desiredGainDb, peakHeadroomDb) * 10) / 10;
  const gain = 10 ** (gainDb / 20);

  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.max(-32_767, Math.min(32_767, Math.round(samples[index] * gain)));
  }
  fadeSamples(samples, format.channels, format.sampleRate, entry.usage);
  writeFileSync(outputPath, encodeWav(samples, format.channels, format.sampleRate));
  manifest.push({ runtimeFile: entry.fileName, sourceFile: sourceRelative, gainDb });
}

manifest.sort((a, b) => a.runtimeFile.localeCompare(b.runtimeFile));
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const mappedMusic = new Set(Object.values(MUSIC_MASTERS));
const mappedSfx = new Set(Object.values(SFX_MASTERS));
const unusedMasters = [...mappedSfx].filter((name) => !usedSfxMasters.has(name));
if (unusedMasters.length > 0)
  throw new Error(`Unused mapped SFX masters: ${unusedMasters.join(', ')}`);

const sourceHashes = Object.fromEntries(
  [...new Set([...mappedMusic, ...mappedSfx])].sort().map((fileName) => [
    fileName,
    createHash('sha256')
      .update(readFileSync(resolve(repositoryRoot, batchDirectory, fileName)))
      .digest('hex'),
  ]),
);
writeFileSync(
  resolve(repositoryRoot, batchDirectory, 'source-sha256.json'),
  `${JSON.stringify(sourceHashes, null, 2)}\n`,
);

console.log(`Built ${manifest.length} AI-replacement audio files.`);
