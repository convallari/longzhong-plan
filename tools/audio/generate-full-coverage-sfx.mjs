import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const outputRoot = resolve(repositoryRoot, 'materials/audio/generated/2026-08-31_full-coverage');

function randomSource(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function createTrack(durationSeconds) {
  const frameCount = Math.round(durationSeconds * SAMPLE_RATE);
  return { left: new Float64Array(frameCount), right: new Float64Array(frameCount) };
}

function envelope(time, duration, attack = 0.04, release = 0.18) {
  const attackGain = Math.min(1, time / Math.max(attack, 0.001));
  const releaseGain = Math.min(1, (duration - time) / Math.max(release, 0.001));
  return Math.max(0, Math.min(attackGain, releaseGain));
}

function stereoGains(pan) {
  const angle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
}

function addTone(track, options) {
  const {
    start,
    duration,
    frequency,
    endFrequency = frequency,
    amplitude,
    pan = 0,
    attack = 0.025,
    release = 0.16,
    harmonics = [1],
  } = options;
  const firstFrame = Math.round(start * SAMPLE_RATE);
  const frameCount = Math.round(duration * SAMPLE_RATE);
  const [leftGain, rightGain] = stereoGains(pan);
  let phase = 0;
  for (let index = 0; index < frameCount && firstFrame + index < track.left.length; index += 1) {
    const time = index / SAMPLE_RATE;
    const progress = time / duration;
    const currentFrequency = frequency * (endFrequency / frequency) ** progress;
    phase += (2 * Math.PI * currentFrequency) / SAMPLE_RATE;
    let sample = 0;
    let harmonicWeight = 0;
    for (let harmonic = 0; harmonic < harmonics.length; harmonic += 1) {
      const weight = harmonics[harmonic];
      sample += Math.sin(phase * (harmonic + 1)) * weight;
      harmonicWeight += Math.abs(weight);
    }
    sample = (sample / harmonicWeight) * amplitude * envelope(time, duration, attack, release);
    track.left[firstFrame + index] += sample * leftGain;
    track.right[firstFrame + index] += sample * rightGain;
  }
}

function addNoise(track, options) {
  const {
    start,
    duration,
    amplitude,
    seed,
    pan = 0,
    attack = 0.03,
    release = 0.15,
    lowPassHz = 4_000,
    highPassHz = 0,
  } = options;
  const random = randomSource(seed);
  const firstFrame = Math.round(start * SAMPLE_RATE);
  const frameCount = Math.round(duration * SAMPLE_RATE);
  const [leftGain, rightGain] = stereoGains(pan);
  const lowAlpha = 1 - Math.exp((-2 * Math.PI * lowPassHz) / SAMPLE_RATE);
  const highAlpha = 1 - Math.exp((-2 * Math.PI * highPassHz) / SAMPLE_RATE);
  let low = 0;
  let bass = 0;
  for (let index = 0; index < frameCount && firstFrame + index < track.left.length; index += 1) {
    const time = index / SAMPLE_RATE;
    const white = random() * 2 - 1;
    low += lowAlpha * (white - low);
    bass += highAlpha * (low - bass);
    const filtered = highPassHz > 0 ? low - bass : low;
    const sample = filtered * amplitude * envelope(time, duration, attack, release);
    track.left[firstFrame + index] += sample * leftGain;
    track.right[firstFrame + index] += sample * rightGain;
  }
}

function addEcho(track, delaySeconds, amount) {
  const delay = Math.round(delaySeconds * SAMPLE_RATE);
  for (let index = delay; index < track.left.length; index += 1) {
    track.left[index] += track.right[index - delay] * amount;
    track.right[index] += track.left[index - delay] * amount;
  }
}

function addChime(track, start, notes, amplitude = 0.28) {
  notes.forEach((frequency, index) => {
    addTone(track, {
      start: start + index * 0.13,
      duration: 0.55,
      frequency,
      amplitude: amplitude * (1 - index * 0.08),
      pan: index % 2 === 0 ? -0.18 : 0.18,
      attack: 0.008,
      release: 0.42,
      harmonics: [1, 0.35, 0.12],
    });
  });
}

function scatterNoise(track, options) {
  const random = randomSource(options.seed);
  for (let index = 0; index < options.count; index += 1) {
    addNoise(track, {
      start: options.start + random() * options.span,
      duration: options.minDuration + random() * options.durationRange,
      amplitude: options.amplitude * (0.65 + random() * 0.35),
      seed: options.seed + index * 101,
      pan: random() * 1.5 - 0.75,
      attack: 0.005,
      release: 0.04,
      lowPassHz: options.lowPassHz,
      highPassHz: options.highPassHz,
    });
  }
}

function normalize(track, targetPeak) {
  let peak = 0;
  for (let index = 0; index < track.left.length; index += 1) {
    peak = Math.max(peak, Math.abs(track.left[index]), Math.abs(track.right[index]));
  }
  const gain = peak === 0 ? 0 : targetPeak / peak;
  for (let index = 0; index < track.left.length; index += 1) {
    track.left[index] *= gain;
    track.right[index] *= gain;
  }
}

function wavBuffer(track) {
  const dataSize = track.left.length * CHANNELS * 2;
  const wav = Buffer.alloc(44 + dataSize);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(CHANNELS, 22);
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28);
  wav.writeUInt16LE(CHANNELS * 2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < track.left.length; index += 1) {
    wav.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, track.left[index])) * 32_767),
      44 + index * 4,
    );
    wav.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, track.right[index])) * 32_767),
      46 + index * 4,
    );
  }
  return wav;
}

function tonalCue(duration, tones, targetPeak = 0.62) {
  const track = createTrack(duration);
  tones.forEach((tone) => addTone(track, tone));
  addEcho(track, 0.085, 0.12);
  normalize(track, targetPeak);
  return track;
}

function paperCue(duration, seed, chimeNotes = []) {
  const track = createTrack(duration);
  addNoise(track, {
    start: 0.03,
    duration: duration * 0.72,
    amplitude: 0.42,
    seed,
    pan: -0.2,
    attack: 0.02,
    release: 0.2,
    lowPassHz: 6_500,
    highPassHz: 500,
  });
  scatterNoise(track, {
    seed: seed + 9,
    count: 5,
    start: 0.08,
    span: duration * 0.55,
    minDuration: 0.03,
    durationRange: 0.08,
    amplitude: 0.28,
    lowPassHz: 8_000,
    highPassHz: 1_200,
  });
  if (chimeNotes.length > 0) addChime(track, duration * 0.38, chimeNotes, 0.18);
  normalize(track, 0.58);
  return track;
}

const uiError = tonalCue(0.48, [
  { start: 0, duration: 0.3, frequency: 430, endFrequency: 315, amplitude: 0.34, pan: -0.08 },
  { start: 0.12, duration: 0.3, frequency: 350, endFrequency: 250, amplitude: 0.24, pan: 0.08 },
]);
const recovered = tonalCue(0.76, [
  { start: 0, duration: 0.38, frequency: 330, endFrequency: 440, amplitude: 0.25, pan: -0.12 },
  { start: 0.2, duration: 0.48, frequency: 495, endFrequency: 660, amplitude: 0.3, pan: 0.12 },
]);
const pause = tonalCue(0.62, [
  { start: 0, duration: 0.45, frequency: 520, endFrequency: 330, amplitude: 0.32, pan: 0 },
]);
const resume = tonalCue(0.68, [
  { start: 0, duration: 0.5, frequency: 330, endFrequency: 540, amplitude: 0.31, pan: 0 },
]);
const responseComplete = tonalCue(0.4, [
  { start: 0, duration: 0.22, frequency: 620, amplitude: 0.24, pan: -0.1 },
  { start: 0.12, duration: 0.23, frequency: 820, amplitude: 0.22, pan: 0.1 },
]);
const growthAdvance = tonalCue(0.9, [
  { start: 0, duration: 0.6, frequency: 392, endFrequency: 523.25, amplitude: 0.27, pan: -0.18 },
  {
    start: 0.22,
    duration: 0.58,
    frequency: 523.25,
    endFrequency: 659.25,
    amplitude: 0.3,
    pan: 0.18,
  },
]);
const growthCost = tonalCue(0.9, [
  { start: 0, duration: 0.6, frequency: 493.88, endFrequency: 369.99, amplitude: 0.27, pan: 0.16 },
  {
    start: 0.24,
    duration: 0.55,
    frequency: 369.99,
    endFrequency: 293.66,
    amplitude: 0.28,
    pan: -0.16,
  },
]);

function makeBattleSignal() {
  const track = createTrack(2.1);
  [0, 0.72, 1.42].forEach((start, index) => {
    addTone(track, {
      start,
      duration: 0.58,
      frequency: index === 1 ? 293.66 : 246.94,
      amplitude: 0.42,
      pan: index % 2 === 0 ? -0.12 : 0.12,
      attack: 0.06,
      release: 0.2,
      harmonics: [1, 0.48, 0.22, 0.08],
    });
  });
  addEcho(track, 0.17, 0.16);
  normalize(track, 0.66);
  return track;
}

function makeFireAssault() {
  const track = createTrack(3.6);
  addNoise(track, {
    start: 0,
    duration: 3.55,
    amplitude: 0.26,
    seed: 0xf1a5,
    attack: 0.22,
    release: 0.42,
    lowPassHz: 5_500,
    highPassHz: 180,
  });
  scatterNoise(track, {
    seed: 0xf173,
    count: 26,
    start: 0.15,
    span: 3.05,
    minDuration: 0.025,
    durationRange: 0.1,
    amplitude: 0.75,
    lowPassHz: 10_000,
    highPassHz: 900,
  });
  addTone(track, {
    start: 0.08,
    duration: 1.15,
    frequency: 430,
    endFrequency: 150,
    amplitude: 0.16,
    pan: -0.25,
    attack: 0.08,
    release: 0.35,
  });
  normalize(track, 0.72);
  return track;
}

function makeVictorySequence() {
  const track = createTrack(3.1);
  addChime(track, 0.05, [392, 493.88, 587.33], 0.25);
  addTone(track, {
    start: 0.62,
    duration: 2.2,
    frequency: 196,
    endFrequency: 392,
    amplitude: 0.31,
    pan: 0,
    attack: 0.12,
    release: 0.65,
    harmonics: [1, 0.42, 0.2, 0.08],
  });
  addChime(track, 1.55, [523.25, 659.25, 783.99], 0.22);
  addEcho(track, 0.19, 0.17);
  normalize(track, 0.68);
  return track;
}

function makeCottageAmbience() {
  const track = createTrack(8);
  addNoise(track, {
    start: 0,
    duration: 8,
    amplitude: 0.34,
    seed: 0xc077a9e,
    attack: 0.55,
    release: 0.75,
    lowPassHz: 1_350,
    highPassHz: 90,
  });
  [1.3, 3.85, 6.2].forEach((start, index) => {
    addTone(track, {
      start,
      duration: 0.65,
      frequency: 760 + index * 95,
      endFrequency: 1_080 + index * 80,
      amplitude: 0.1,
      pan: index % 2 === 0 ? -0.55 : 0.5,
      attack: 0.08,
      release: 0.34,
      harmonics: [1, 0.18],
    });
  });
  addEcho(track, 0.24, 0.08);
  normalize(track, 0.48);
  return track;
}

const sounds = [
  ['ui-error-soft.wav', uiError],
  ['ui-recovered.wav', recovered],
  ['record-load.wav', paperCue(0.95, 0x10ad, [523.25, 659.25])],
  ['ui-pause.wav', pause],
  ['ui-resume.wav', resume],
  ['response-complete.wav', responseComplete],
  ['growth-advance.wav', growthAdvance],
  ['growth-cost.wav', growthCost],
  ['journal-unlock.wav', paperCue(1.12, 0x70a1, [587.33, 783.99])],
  ['record-delete.wav', paperCue(0.78, 0xde1e)],
  ['narrative-wake-rustle.wav', paperCue(1.35, 0xa11ce)],
  ['narrative-tactical-map.wav', paperCue(1.5, 0x7ac71c, [293.66])],
  ['narrative-battle-signal.wav', makeBattleSignal()],
  ['narrative-fire-assault.wav', makeFireAssault()],
  ['narrative-victory-sequence.wav', makeVictorySequence()],
  ['ambience-cottage.wav', makeCottageAmbience()],
];

mkdirSync(outputRoot, { recursive: true });
for (const [fileName, track] of sounds) {
  writeFileSync(resolve(outputRoot, fileName), wavBuffer(track));
}

console.log(
  `Generated ${sounds.length} deterministic PCM16 stereo WAV files at ${SAMPLE_RATE} Hz.`,
);
