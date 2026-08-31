import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { format } from 'prettier';

const SAMPLE_RATE = 48_000;
const CHANNELS = 2;
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
const outputRoot = resolve(
  repositoryRoot,
  'materials/audio/generated/2026-08-31_perceptual-coverage',
);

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
    let weight = 0;
    harmonics.forEach((harmonicWeight, harmonic) => {
      sample += Math.sin(phase * (harmonic + 1)) * harmonicWeight;
      weight += Math.abs(harmonicWeight);
    });
    sample = (sample / weight) * amplitude * envelope(time, duration, attack, release);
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

function makePaperUi(duration, seed, startFrequency, endFrequency) {
  const track = createTrack(duration);
  addNoise(track, {
    start: 0.015,
    duration: duration * 0.82,
    amplitude: 0.42,
    seed,
    lowPassHz: 7_200,
    highPassHz: 700,
    release: duration * 0.36,
  });
  addTone(track, {
    start: duration * 0.18,
    duration: duration * 0.62,
    frequency: startFrequency,
    endFrequency,
    amplitude: 0.24,
    pan: 0.08,
    release: duration * 0.32,
    harmonics: [1, 0.24, 0.08],
  });
  normalize(track, 0.58);
  return track;
}

function addScatteredRustle(track, seed, duration, count, amplitude, lowPassHz) {
  const random = randomSource(seed);
  for (let index = 0; index < count; index += 1) {
    const rustleDuration = 0.08 + random() * 0.26;
    addNoise(track, {
      start: 0.5 + random() * Math.max(0.1, duration - rustleDuration - 1),
      duration: rustleDuration,
      amplitude: amplitude * (0.55 + random() * 0.45),
      seed: seed + index * 137,
      pan: random() * 1.5 - 0.75,
      attack: 0.015,
      release: 0.07,
      lowPassHz,
      highPassHz: 240,
    });
  }
}

function makeAmbience({ duration, seed, lowPassHz, pulseFrequency, pulseCount, airy = false }) {
  const track = createTrack(duration);
  addNoise(track, {
    start: 0,
    duration,
    amplitude: 0.34,
    seed,
    attack: 0.7,
    release: 1.2,
    lowPassHz,
    highPassHz: 45,
  });
  addNoise(track, {
    start: 0.15,
    duration: duration - 0.3,
    amplitude: airy ? 0.12 : 0.08,
    seed: seed + 41,
    pan: 0.25,
    attack: 0.9,
    release: 1.1,
    lowPassHz: airy ? 4_800 : 2_200,
    highPassHz: 650,
  });
  const random = randomSource(seed + 73);
  for (let index = 0; index < pulseCount; index += 1) {
    const start = 1 + (index * (duration - 2)) / Math.max(1, pulseCount) + random() * 0.6;
    addTone(track, {
      start,
      duration: 0.45 + random() * 0.5,
      frequency: pulseFrequency * (0.9 + random() * 0.2),
      endFrequency: pulseFrequency * (0.72 + random() * 0.16),
      amplitude: 0.07,
      pan: random() * 1.2 - 0.6,
      attack: 0.08,
      release: 0.3,
      harmonics: [1, 0.22],
    });
  }
  addScatteredRustle(track, seed + 101, duration, Math.round(duration * 0.7), 0.17, 5_600);
  addEcho(track, 0.23, 0.07);
  normalize(track, 0.5);
  return track;
}

function makeTransition(seed, rootFrequency, accentFrequency, tension) {
  const duration = 5;
  const track = createTrack(duration);
  addNoise(track, {
    start: 0,
    duration,
    amplitude: 0.3,
    seed,
    attack: 0.12,
    release: 0.65,
    lowPassHz: 2_200 + tension * 900,
    highPassHz: 80,
  });
  addTone(track, {
    start: 0.08,
    duration: 4.65,
    frequency: rootFrequency,
    endFrequency: rootFrequency * (1.12 + tension * 0.08),
    amplitude: 0.22,
    attack: 0.18,
    release: 0.8,
    harmonics: [1, 0.38, 0.16, 0.06],
  });
  [0.65, 2.05, 3.48].forEach((start, index) => {
    addTone(track, {
      start,
      duration: 0.82,
      frequency: accentFrequency * (1 + index * 0.12),
      endFrequency: accentFrequency * (0.78 + index * 0.08),
      amplitude: 0.18 + tension * 0.04,
      pan: index % 2 === 0 ? -0.22 : 0.22,
      attack: 0.035,
      release: 0.4,
      harmonics: [1, 0.42, 0.18],
    });
  });
  addScatteredRustle(track, seed + 19, duration, 9, 0.21, 7_500);
  addEcho(track, 0.18, 0.14);
  normalize(track, 0.68);
  return track;
}

const soundDefinitions = [
  ['ui-paper-tab.wav', 0.32, '志册分类与条目纸签切换', makePaperUi(0.32, 0x31ab, 820, 1_040)],
  ['ui-modal-open.wav', 0.46, '删除等确认纸条展开', makePaperUi(0.46, 0x42cd, 510, 620)],
  ['ui-cancel-soft.wav', 0.36, '取消确认与轻收回', makePaperUi(0.36, 0x53ef, 620, 470)],
  ['ui-action-start.wav', 0.44, '异步操作已经受理', makePaperUi(0.44, 0x6411, 540, 760)],
  ['ui-record-select.wav', 0.58, '选择一卷存档开始续写', makePaperUi(0.58, 0x7523, 430, 650)],
  [
    'transition-act1-to-act2.wav',
    5,
    '第一幕至第二幕同步声景',
    makeTransition(0x1202, 147, 294, 0.35),
  ],
  [
    'transition-act2-to-act3.wav',
    5,
    '第二幕至第三幕同步声景',
    makeTransition(0x2303, 165, 330, 0.22),
  ],
  [
    'transition-act3-to-act4.wav',
    5,
    '第三幕至第四幕同步声景',
    makeTransition(0x3404, 174, 392, 0.18),
  ],
  [
    'transition-act4-to-act5.wav',
    5,
    '第四幕至第五幕同步声景',
    makeTransition(0x4505, 131, 262, 0.42),
  ],
  [
    'transition-act5-to-act6.wav',
    5,
    '第五幕至第六幕同步声景',
    makeTransition(0x5606, 110, 220, 0.72),
  ],
  [
    'ambience-xinye-camp.wav',
    16,
    '第二幕新野营中有限氛围',
    makeAmbience({
      duration: 16,
      seed: 0xa201,
      lowPassHz: 1_600,
      pulseFrequency: 124,
      pulseCount: 4,
    }),
  ],
  [
    'ambience-departure-road.wav',
    15,
    '驿道与归途有限氛围',
    makeAmbience({
      duration: 15,
      seed: 0xa302,
      lowPassHz: 2_100,
      pulseFrequency: 184,
      pulseCount: 5,
      airy: true,
    }),
  ],
  [
    'ambience-xinye-residence.wav',
    16,
    '第三幕新野宅中有限氛围',
    makeAmbience({
      duration: 16,
      seed: 0xa403,
      lowPassHz: 1_250,
      pulseFrequency: 220,
      pulseCount: 3,
    }),
  ],
  [
    'ambience-cottage-road.wav',
    18,
    '第四幕草庐山路有限氛围',
    makeAmbience({
      duration: 18,
      seed: 0xa504,
      lowPassHz: 2_500,
      pulseFrequency: 310,
      pulseCount: 5,
      airy: true,
    }),
  ],
  [
    'ambience-command-tent.wav',
    17,
    '第五幕军帐有限氛围',
    makeAmbience({
      duration: 17,
      seed: 0xa605,
      lowPassHz: 1_450,
      pulseFrequency: 98,
      pulseCount: 5,
    }),
  ],
];

mkdirSync(outputRoot, { recursive: true });
const rows = [];
for (const [fileName, duration, purpose, track] of soundDefinitions) {
  const wav = wavBuffer(track);
  writeFileSync(resolve(outputRoot, fileName), wav);
  const hash = createHash('sha256').update(wav).digest('hex');
  rows.push(`| \`${fileName}\` | ${duration.toFixed(2)} s | \`${hash}\` | ${purpose} |`);
}

const readme = `# 2026-08-31 听感覆盖程序生成音效

- 生成工具：\`tools/audio/generate-perceptual-coverage-sfx.mjs\`
- 规格：48 kHz、PCM16、stereo
- 外部输入：无；不调用网络、模型、第三方采样或音频库
- 可复现性：固定算法、种子和参数；重复运行产生相同字节
- 混音边界：全部为有限时长非循环声音；场景声由运行时淡入，遇到新场景或主事件时淡出
- 状态：项目自制开发版；最终音色、相对响度和设备疲劳仍由项目负责人试听验收

| 文件 | 时长 | SHA-256 | 唯一用途 |
| --- | ---: | --- | --- |
${rows.join('\n')}
`;
writeFileSync(
  resolve(outputRoot, 'README.md'),
  await format(readme, { parser: 'markdown' }),
  'utf8',
);
console.log(`Generated ${soundDefinitions.length} perceptual-coverage WAV files.`);
