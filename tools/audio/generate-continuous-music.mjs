import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { format } from 'prettier';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
const DURATION = 24;
const FRAME_COUNT = SAMPLE_RATE * DURATION;
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const outputRoot = resolve(repositoryRoot, 'materials/audio/generated/2026-08-31_continuous-music');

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

function createTrack() {
  return { left: new Float64Array(FRAME_COUNT), right: new Float64Array(FRAME_COUNT) };
}

function stereoGains(pan) {
  const angle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
}

function quantizedFrequency(frequency) {
  return Math.max(1, Math.round(frequency * DURATION)) / DURATION;
}

function addPeriodicTone(track, { frequency, amplitude, pan = 0, harmonics = [1], lfo = 0 }) {
  const [leftGain, rightGain] = stereoGains(pan);
  const baseFrequency = quantizedFrequency(frequency);
  const lfoCycles = Math.max(1, Math.round(lfo * DURATION));
  for (let index = 0; index < FRAME_COUNT; index += 1) {
    const phase = (2 * Math.PI * baseFrequency * index) / SAMPLE_RATE;
    let sample = 0;
    let weight = 0;
    for (let harmonic = 0; harmonic < harmonics.length; harmonic += 1) {
      sample += Math.sin(phase * (harmonic + 1)) * harmonics[harmonic];
      weight += Math.abs(harmonics[harmonic]);
    }
    const motion =
      lfo === 0 ? 1 : 0.84 + 0.16 * Math.sin((2 * Math.PI * lfoCycles * index) / FRAME_COUNT);
    sample = (sample / weight) * amplitude * motion;
    track.left[index] += sample * leftGain;
    track.right[index] += sample * rightGain;
  }
}

function noteEnvelope(time, duration, attack, release) {
  const rise = Math.min(1, time / attack);
  const fall = Math.min(1, (duration - time) / release);
  return Math.sin((Math.PI * Math.max(0, Math.min(1, rise))) / 2) ** 2 * Math.max(0, fall) ** 2;
}

function addCyclicNote(
  track,
  { start, duration, frequency, amplitude, pan = 0, attack = 0.025, release = 0.5, timbre },
) {
  const firstFrame = Math.round(start * SAMPLE_RATE) % FRAME_COUNT;
  const noteFrames = Math.round(duration * SAMPLE_RATE);
  const [leftGain, rightGain] = stereoGains(pan);
  let phase = 0;
  for (let index = 0; index < noteFrames; index += 1) {
    const time = index / SAMPLE_RATE;
    phase += (2 * Math.PI * frequency) / SAMPLE_RATE;
    const shimmer =
      Math.sin(phase) + Math.sin(phase * 2.003) * timbre + Math.sin(phase * 3.997) * 0.08;
    const body = Math.sin(phase * 0.501) * 0.08;
    const sample =
      (shimmer / (1.08 + timbre) + body) *
      amplitude *
      noteEnvelope(time, duration, attack, release) *
      Math.exp(-time * 0.32);
    const destination = (firstFrame + index) % FRAME_COUNT;
    track.left[destination] += sample * leftGain;
    track.right[destination] += sample * rightGain;
  }
}

function addCyclicDrum(track, { start, duration, amplitude, frequency, pan, seed }) {
  const random = randomSource(seed);
  const firstFrame = Math.round(start * SAMPLE_RATE) % FRAME_COUNT;
  const hitFrames = Math.round(duration * SAMPLE_RATE);
  let phase = 0;
  let filteredNoise = 0;
  for (let index = 0; index < hitFrames; index += 1) {
    const time = index / SAMPLE_RATE;
    const sweep = frequency * (1 - 0.52 * (time / duration));
    phase += (2 * Math.PI * sweep) / SAMPLE_RATE;
    filteredNoise += 0.035 * (random() * 2 - 1 - filteredNoise);
    const envelope = Math.exp(-time * 10) * noteEnvelope(time, duration, 0.008, 0.09);
    const sample = (Math.sin(phase) * 0.82 + filteredNoise * 0.18) * amplitude * envelope;
    const destination = (firstFrame + index) % FRAME_COUNT;
    const [leftGain, rightGain] = stereoGains(pan);
    track.left[destination] += sample * leftGain;
    track.right[destination] += sample * rightGain;
  }
}

function addPeriodicAir(track, seed, amplitude, brightness) {
  const random = randomSource(seed);
  const components = Array.from({ length: 5 }, (_, index) => ({
    cycles: Math.round((70 + brightness * 90 + random() * 260 + index * 19) * DURATION),
    phase: random() * Math.PI * 2,
    amplitude: (amplitude * (0.42 + random() * 0.58)) / (index + 1) ** 0.45,
    pan: random() * 1.4 - 0.7,
  }));
  for (const component of components) {
    const [leftGain, rightGain] = stereoGains(component.pan);
    for (let index = 0; index < FRAME_COUNT; index += 1) {
      const sample =
        Math.sin((2 * Math.PI * component.cycles * index) / FRAME_COUNT + component.phase) *
        component.amplitude;
      track.left[index] += sample * leftGain;
      track.right[index] += sample * rightGain;
    }
  }
}

function addCircularEcho(track, delaySeconds, amount) {
  const delay = Math.round(delaySeconds * SAMPLE_RATE);
  const dryLeft = track.left.slice();
  const dryRight = track.right.slice();
  for (let index = 0; index < FRAME_COUNT; index += 1) {
    const source = (index - delay + FRAME_COUNT) % FRAME_COUNT;
    track.left[index] += dryRight[source] * amount;
    track.right[index] += dryLeft[source] * amount;
  }
}

function normalize(track, targetPeak) {
  let peak = 0;
  for (let index = 0; index < FRAME_COUNT; index += 1) {
    peak = Math.max(peak, Math.abs(track.left[index]), Math.abs(track.right[index]));
  }
  const gain = targetPeak / peak;
  for (let index = 0; index < FRAME_COUNT; index += 1) {
    track.left[index] *= gain;
    track.right[index] *= gain;
  }
}

function frequencyFromStep(root, step) {
  return root * 2 ** (step / 12);
}

function makeMusic(definition) {
  const track = createTrack();
  const random = randomSource(definition.seed);
  addPeriodicTone(track, {
    frequency: definition.root / 2,
    amplitude: 0.052,
    pan: -0.18,
    harmonics: [1, 0.34, 0.12],
    lfo: 1 / 12,
  });
  addPeriodicTone(track, {
    frequency: (definition.root * 3) / 4,
    amplitude: 0.035,
    pan: 0.2,
    harmonics: [1, 0.22],
    lfo: 1 / 8,
  });
  addPeriodicAir(
    track,
    definition.seed + 31,
    0.008 + definition.brightness * 0.004,
    definition.brightness,
  );

  const beat = 1.5;
  definition.melody.forEach((step, index) => {
    if (step === null) return;
    addCyclicNote(track, {
      start: index * beat,
      duration: 1.25 + random() * 0.5,
      frequency: frequencyFromStep(definition.root, step + 12),
      amplitude: 0.12 + definition.intensity * 0.025,
      pan: index % 2 === 0 ? -0.32 : 0.28,
      release: 0.48,
      timbre: 0.34 + definition.brightness * 0.18,
    });
  });

  definition.counter.forEach((step, index) => {
    if (step === null) return;
    addCyclicNote(track, {
      start: index * 3 + 0.68,
      duration: 2.2,
      frequency: frequencyFromStep(definition.root, step + 7),
      amplitude: 0.07,
      pan: 0.08,
      attack: 0.22,
      release: 0.72,
      timbre: 0.12,
    });
  });

  if (definition.intensity > 0.25) {
    for (let index = 0; index < 8; index += 1) {
      addCyclicDrum(track, {
        start: index * 3 + (index % 2) * 0.18,
        duration: 0.46,
        amplitude: 0.055 + definition.intensity * 0.045,
        frequency: 78 + definition.intensity * 34,
        pan: index % 2 === 0 ? -0.1 : 0.12,
        seed: definition.seed + index * 97,
      });
    }
  }
  addCircularEcho(track, 0.37, 0.1 + definition.brightness * 0.025);
  normalize(track, 0.52);
  return track;
}

function wavBuffer(track) {
  const dataSize = FRAME_COUNT * CHANNELS * 2;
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
  for (let index = 0; index < FRAME_COUNT; index += 1) {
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

function metrics(track) {
  let peak = 0;
  let energy = 0;
  for (let index = 0; index < FRAME_COUNT; index += 1) {
    peak = Math.max(peak, Math.abs(track.left[index]), Math.abs(track.right[index]));
    energy += track.left[index] ** 2 + track.right[index] ** 2;
  }
  const rms = Math.sqrt(energy / (FRAME_COUNT * 2));
  const seam = Math.max(
    Math.abs(track.left[0] - track.left[FRAME_COUNT - 1]),
    Math.abs(track.right[0] - track.right[FRAME_COUNT - 1]),
  );
  return {
    peakDb: 20 * Math.log10(peak),
    rmsDb: 20 * Math.log10(rms),
    seam,
  };
}

const definitions = [
  {
    file: 'music-cover-scroll.wav',
    purpose: '封面、开篇首页、载入与阻塞页',
    root: 146.83,
    seed: 0x1101,
    intensity: 0.12,
    brightness: 0.35,
    melody: [0, 4, 7, 9, 7, 4, 2, null, 0, 2, 4, 7, 9, 7, 4, null],
    counter: [0, null, 4, 2, 0, null, 7, 4],
  },
  {
    file: 'music-act1-watchful.wav',
    purpose: '第一幕新野初试的戒备与试探',
    root: 110,
    seed: 0x2202,
    intensity: 0.42,
    brightness: 0.42,
    melody: [0, 3, 5, 7, 10, 7, 5, 3, 0, 5, 7, 10, 12, 10, 7, 5],
    counter: [0, 5, 3, null, 0, 7, 5, 3],
  },
  {
    file: 'music-act2-farewell.wav',
    purpose: '第二幕徐庶离别的克制与余韵',
    root: 146.83,
    seed: 0x3303,
    intensity: 0.18,
    brightness: 0.25,
    melody: [7, 4, 2, 0, null, 2, 4, 7, 9, 7, 4, 2, 0, null, -3, 0],
    counter: [0, null, -3, 2, 0, null, 4, 2],
  },
  {
    file: 'music-act3-seeking.wav',
    purpose: '第三幕再访隆中的行路与求索',
    root: 98,
    seed: 0x4404,
    intensity: 0.28,
    brightness: 0.5,
    melody: [0, 2, 5, 7, 9, 7, 5, 2, 0, 5, 9, 12, 9, 7, 5, 2],
    counter: [0, 5, 2, 7, 5, 2, 0, 5],
  },
  {
    file: 'music-act4-cottage.wav',
    purpose: '第四幕草庐相会的澄明与展开',
    root: 130.81,
    seed: 0x5505,
    intensity: 0.15,
    brightness: 0.62,
    melody: [0, 4, 7, 11, 9, 7, 4, 2, 0, 4, 7, 9, 12, 11, 7, 4],
    counter: [0, 4, 7, 4, 2, 7, 4, 0],
  },
  {
    file: 'music-act5-command.wav',
    purpose: '第五幕受命与整军的沉着推进',
    root: 110,
    seed: 0x6606,
    intensity: 0.58,
    brightness: 0.38,
    melody: [0, 5, 7, 10, 7, 5, 3, 5, 0, 3, 5, 7, 10, 12, 10, 7],
    counter: [0, 5, 3, 7, 0, 5, 7, 3],
  },
  {
    file: 'music-act6-bowang.wav',
    purpose: '第六幕博望交锋的紧张与决断',
    root: 82.41,
    seed: 0x7707,
    intensity: 0.86,
    brightness: 0.7,
    melody: [0, 3, 5, 8, 10, 8, 5, 3, 0, 5, 8, 10, 12, 10, 8, 5],
    counter: [0, 5, 3, 8, 0, 8, 5, 3],
  },
  {
    file: 'music-epilogue-ink.wav',
    purpose: '六幕列传成文后的回望与收束',
    root: 146.83,
    seed: 0x8808,
    intensity: 0.1,
    brightness: 0.3,
    melody: [0, 4, 7, 9, 12, 9, 7, 4, 2, 4, 7, 9, 7, 4, 2, 0],
    counter: [0, null, 4, 7, 2, null, 4, 0],
  },
];

mkdirSync(outputRoot, { recursive: true });
const rows = [];
for (const definition of definitions) {
  const track = makeMusic(definition);
  const wav = wavBuffer(track);
  writeFileSync(resolve(outputRoot, definition.file), wav);
  const hash = createHash('sha256').update(wav).digest('hex');
  const measurement = metrics(track);
  rows.push(
    `| \`${definition.file}\` | ${DURATION.toFixed(2)} s | ${measurement.peakDb.toFixed(1)} dBFS | ${measurement.rmsDb.toFixed(1)} dBFS | ${measurement.seam.toFixed(5)} | \`${hash}\` | ${definition.purpose} |`,
  );
}

const readme = `# 2026-08-31 全程循环背景音乐

- 生成工具：\`tools/audio/generate-continuous-music.mjs\`
- 规格：48 kHz、PCM16、stereo；每条 24 秒；运行时无缝循环
- 外部输入：无；不调用网络、模型、第三方采样或音频库
- 可复现性：固定算法、种子和参数；重复运行产生相同字节
- 混音边界：音乐独立于效果音；切幕交叉淡化；首次浏览器交互解锁后持续播放
- 状态：项目自制开发版；最终音色、重复疲劳与扬声器听感仍由项目负责人试听验收

| 文件 | 时长 | 峰值 | 全段 RMS | 首尾接缝差 | SHA-256 | 唯一用途 |
| --- | ---: | ---: | ---: | ---: | --- | --- |
${rows.join('\n')}
`;
writeFileSync(
  resolve(outputRoot, 'README.md'),
  await format(readme, { parser: 'markdown' }),
  'utf8',
);
console.log(`Generated ${definitions.length} continuous-music WAV files.`);
