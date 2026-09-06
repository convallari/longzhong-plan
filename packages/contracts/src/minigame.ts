import type { JsonPrimitive } from './json';
import type { MiniGameId, RunId } from './ids';
import { parseStableId, stableId } from './ids';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const MINIGAME_CONTRACT_VERSION = 1 as const;
export const MINIGAME_HOST_PROTOCOL_VERSION = 1 as const;
export const MINIGAME_OUTCOMES = ['excellent', 'success', 'partial', 'failed'] as const;
export const MINIGAME_HOST_EVENT_TYPES = ['ready', 'completed', 'runtime_error'] as const;

export type MiniGameOutcome = (typeof MINIGAME_OUTCOMES)[number];
export type MiniGameHostEventType = (typeof MINIGAME_HOST_EVENT_TYPES)[number];

export interface MiniGameAccessibilityOptions {
  readonly reducedMotion: boolean;
  readonly subtitles: boolean;
  readonly musicVolume: number;
  readonly effectsVolume: number;
}

export interface MiniGameLaunchRequest {
  readonly protocolVersion: typeof MINIGAME_HOST_PROTOCOL_VERSION;
  readonly runId: RunId;
  readonly minigameId: MiniGameId;
  readonly scenarioId: string;
  readonly seed: string;
  readonly difficultyPresetId: string;
  readonly dutyId: string | null;
  readonly locale: string;
  readonly accessibility: MiniGameAccessibilityOptions;
}

export type MiniGameHostEvent =
  | {
      readonly protocolVersion: typeof MINIGAME_HOST_PROTOCOL_VERSION;
      readonly type: 'ready';
      readonly runId: RunId;
    }
  | {
      readonly protocolVersion: typeof MINIGAME_HOST_PROTOCOL_VERSION;
      readonly type: 'completed';
      readonly runId: RunId;
      readonly result: MiniGameResult;
    }
  | {
      readonly protocolVersion: typeof MINIGAME_HOST_PROTOCOL_VERSION;
      readonly type: 'runtime_error';
      readonly runId: RunId;
      readonly errorCode: string;
    };

function parseAccessibility(value: unknown): MiniGameAccessibilityOptions {
  const object = readObject(value, 'MiniGameLaunchRequest.accessibility');
  assertExactKeys(
    object,
    ['reducedMotion', 'subtitles', 'musicVolume', 'effectsVolume'],
    'MiniGameLaunchRequest.accessibility',
  );
  return {
    reducedMotion: readBoolean(
      object.reducedMotion,
      'MiniGameLaunchRequest.accessibility.reducedMotion',
    ),
    subtitles: readBoolean(object.subtitles, 'MiniGameLaunchRequest.accessibility.subtitles'),
    musicVolume: readInteger(
      object.musicVolume,
      'MiniGameLaunchRequest.accessibility.musicVolume',
      { min: 0, max: 100 },
    ),
    effectsVolume: readInteger(
      object.effectsVolume,
      'MiniGameLaunchRequest.accessibility.effectsVolume',
      { min: 0, max: 100 },
    ),
  };
}

export function parseMiniGameLaunchRequest(value: unknown): MiniGameLaunchRequest {
  const object = readObject(value, 'MiniGameLaunchRequest');
  assertExactKeys(
    object,
    [
      'protocolVersion',
      'runId',
      'minigameId',
      'scenarioId',
      'seed',
      'difficultyPresetId',
      'dutyId',
      'locale',
      'accessibility',
    ],
    'MiniGameLaunchRequest',
  );
  const version = readInteger(object.protocolVersion, 'MiniGameLaunchRequest.protocolVersion');
  if (version !== MINIGAME_HOST_PROTOCOL_VERSION) {
    throw new RangeError(`Unsupported MiniGameLaunchRequest version: ${version}`);
  }
  return {
    protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
    runId: stableId.run(object.runId),
    minigameId: stableId.minigame(object.minigameId),
    scenarioId: parseStableId<string>(object.scenarioId, 'MiniGameLaunchRequest.scenarioId'),
    seed: readString(object.seed, 'MiniGameLaunchRequest.seed', { maxLength: 160 }),
    difficultyPresetId: parseStableId<string>(
      object.difficultyPresetId,
      'MiniGameLaunchRequest.difficultyPresetId',
    ),
    dutyId: object.dutyId === null ? null : stableId.duty(object.dutyId),
    locale: readString(object.locale, 'MiniGameLaunchRequest.locale', { maxLength: 16 }),
    accessibility: parseAccessibility(object.accessibility),
  };
}

export interface MiniGameResult {
  readonly contractVersion: typeof MINIGAME_CONTRACT_VERSION;
  readonly runId: RunId;
  readonly minigameId: MiniGameId;
  readonly outcome: MiniGameOutcome;
  readonly score: number;
  readonly tags: readonly string[];
  readonly completedAtMs: number;
  readonly stats: Readonly<Record<string, JsonPrimitive>>;
}

function parseStats(value: unknown): Readonly<Record<string, JsonPrimitive>> {
  const object = readObject(value, 'MiniGameResult.stats');
  const entries = Object.entries(object);

  if (entries.length > 20) {
    throw new RangeError('MiniGameResult.stats may contain at most 20 entries');
  }

  return Object.fromEntries(
    entries.map(([key, statValue]) => {
      parseStableId(key, `MiniGameResult.stats.${key}`);
      if (
        statValue !== null &&
        typeof statValue !== 'string' &&
        typeof statValue !== 'number' &&
        typeof statValue !== 'boolean'
      ) {
        throw new TypeError(`MiniGameResult.stats.${key} must be a JSON primitive`);
      }
      return [key, statValue as JsonPrimitive];
    }),
  );
}

export function parseMiniGameResult(value: unknown): MiniGameResult {
  const object = readObject(value, 'MiniGameResult');
  assertExactKeys(
    object,
    [
      'contractVersion',
      'runId',
      'minigameId',
      'outcome',
      'score',
      'tags',
      'completedAtMs',
      'stats',
    ],
    'MiniGameResult',
  );

  const version = readInteger(object.contractVersion, 'MiniGameResult.contractVersion');
  if (version !== MINIGAME_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported MiniGameResult contract version: ${version}`);
  }

  const tags = readArray(object.tags, 'MiniGameResult.tags', { maxLength: 12 }).map((tag, index) =>
    parseStableId<string>(tag, `MiniGameResult.tags[${index}]`),
  );
  if (new Set(tags).size !== tags.length) {
    throw new TypeError('MiniGameResult.tags must be unique');
  }

  return {
    contractVersion: MINIGAME_CONTRACT_VERSION,
    runId: stableId.run(object.runId),
    minigameId: stableId.minigame(object.minigameId),
    outcome: readEnum(object.outcome, MINIGAME_OUTCOMES, 'MiniGameResult.outcome'),
    score: readInteger(object.score, 'MiniGameResult.score', { min: 0, max: 100 }),
    tags,
    completedAtMs: readInteger(object.completedAtMs, 'MiniGameResult.completedAtMs', { min: 0 }),
    stats: parseStats(object.stats),
  };
}

export function parseMiniGameHostEvent(value: unknown): MiniGameHostEvent {
  const object = readObject(value, 'MiniGameHostEvent');
  const version = readInteger(object.protocolVersion, 'MiniGameHostEvent.protocolVersion');
  if (version !== MINIGAME_HOST_PROTOCOL_VERSION) {
    throw new RangeError(`Unsupported MiniGameHostEvent version: ${version}`);
  }
  const type = readEnum(object.type, MINIGAME_HOST_EVENT_TYPES, 'MiniGameHostEvent.type');
  if (type === 'completed') {
    assertExactKeys(object, ['protocolVersion', 'type', 'runId', 'result'], 'MiniGameHostEvent');
    return {
      protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
      type,
      runId: stableId.run(object.runId),
      result: parseMiniGameResult(object.result),
    };
  }
  if (type === 'ready') {
    assertExactKeys(object, ['protocolVersion', 'type', 'runId'], 'MiniGameHostEvent');
    return {
      protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
      type,
      runId: stableId.run(object.runId),
    };
  }
  assertExactKeys(object, ['protocolVersion', 'type', 'runId', 'errorCode'], 'MiniGameHostEvent');
  return {
    protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
    type,
    runId: stableId.run(object.runId),
    errorCode: parseStableId<string>(object.errorCode, 'MiniGameHostEvent.errorCode'),
  };
}
