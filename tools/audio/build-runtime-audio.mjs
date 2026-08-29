import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const manifestPath = resolve(repositoryRoot, 'tools/audio/runtime-audio-manifest.json');
const outputRoot = resolve(repositoryRoot, 'apps/game-web/public/assets/audio');

function pcm16DataChunk(wav, sourceFile) {
  let offset = 12;
  let pcm16 = false;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString('ascii', offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    const chunkData = offset + 8;
    if (chunkId === 'fmt ') {
      pcm16 = wav.readUInt16LE(chunkData) === 1 && wav.readUInt16LE(chunkData + 14) === 16;
    }
    if (chunkId === 'data') {
      if (!pcm16) throw new TypeError(`Only PCM16 WAV gain is supported: ${sourceFile}`);
      return { offset: chunkData, size: chunkSize };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new TypeError(`WAV data chunk is missing: ${sourceFile}`);
}

function applyGain(wav, gainDb, sourceFile) {
  if (gainDb === 0) return wav;
  const output = Buffer.from(wav);
  const data = pcm16DataChunk(output, sourceFile);
  const gain = 10 ** (gainDb / 20);
  for (let offset = data.offset; offset + 1 < data.offset + data.size; offset += 2) {
    const sample = Math.round(output.readInt16LE(offset) * gain);
    if (sample < -32_767 || sample > 32_767) {
      throw new RangeError(`Gain ${gainDb} dB clips ${sourceFile}`);
    }
    output.writeInt16LE(sample, offset);
  }
  return output;
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
mkdirSync(outputRoot, { recursive: true });
for (const entry of manifest) {
  const sourcePath = resolve(repositoryRoot, entry.sourceFile);
  const outputPath = resolve(outputRoot, entry.runtimeFile);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, applyGain(readFileSync(sourcePath), entry.gainDb, entry.sourceFile));
}

console.log(`Built ${manifest.length} traced runtime audio files.`);
