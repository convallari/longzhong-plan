import type { JsonPrimitive } from './json';
import type { MiniGameId, RunId } from './ids';
import { parseStableId, stableId } from './ids';
import { assertExactKeys, readArray, readEnum, readInteger, readObject } from './validation';

export const MINIGAME_CONTRACT_VERSION = 1 as const;
export const MINIGAME_OUTCOMES = ['excellent', 'success', 'partial', 'failed'] as const;

export type MiniGameOutcome = (typeof MINIGAME_OUTCOMES)[number];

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
