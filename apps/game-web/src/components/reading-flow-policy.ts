import type { FirstSliceRuntimeLine } from '@longzhong/game-runtime';

export const DIALOGUE_CHARACTER_INTERVAL_MS = 78;
export const AI_SPEECH_START_DELAY_MS = 760;
export const PARAGRAPH_MINIMUM_GAP_MS = 720;

export interface ReadingBeat {
  readonly startDelayMs: number;
  readonly characterIntervalMs: number | null;
}

function lineReadingDuration(line: Pick<FirstSliceRuntimeLine, 'kind' | 'text'>): number {
  if (line.kind === 'dialogue') {
    return Math.min(4_600, line.text.length * DIALOGUE_CHARACTER_INTERVAL_MS + 900);
  }
  if (line.kind === 'narration' || line.kind === 'thought') {
    return Math.min(2_700, Math.max(1_050, line.text.length * 38));
  }
  return Math.min(1_800, Math.max(800, line.text.length * 28));
}

export function buildReadingTimeline(
  lines: readonly Pick<FirstSliceRuntimeLine, 'kind' | 'text'>[],
): { readonly beats: readonly ReadingBeat[]; readonly totalMs: number } {
  let cursor = 320;
  const beats = lines.map((line) => {
    const beat = {
      startDelayMs: cursor,
      characterIntervalMs: line.kind === 'dialogue' ? DIALOGUE_CHARACTER_INTERVAL_MS : null,
    };
    cursor += lineReadingDuration(line) + PARAGRAPH_MINIMUM_GAP_MS;
    return beat;
  });
  return { beats, totalMs: lines.length === 0 ? 0 : cursor - PARAGRAPH_MINIMUM_GAP_MS };
}

export function shouldScheduleIdleReaction(input: {
  readonly hasIdle: boolean;
  readonly busy: boolean;
  readonly interactionKind: string;
  readonly draft: string;
}): boolean {
  return (
    input.hasIdle &&
    !input.busy &&
    input.interactionKind === 'idle' &&
    input.draft.trim().length === 0
  );
}

export function readingStreamKey(input: {
  readonly transition: 'stay' | 'turn';
  readonly continuityId: string;
  readonly spreadId: string;
}): string {
  return input.transition === 'stay' ? input.continuityId : input.spreadId;
}

export function splitReadingEntries<
  T extends { readonly speakerName: string | null; readonly text: string },
>(
  entries: readonly T[],
  leftShare = 0.42,
): { readonly left: readonly T[]; readonly right: readonly T[] } {
  if (entries.length < 2) return { left: [], right: entries };
  const weights = entries.map((entry) => entry.text.length + (entry.speakerName === null ? 0 : 8));
  const target = weights.reduce((sum, weight) => sum + weight, 0) * leftShare;
  let running = 0;
  let splitAt = 1;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (let index = 1; index < entries.length; index += 1) {
    running += weights[index - 1] ?? 0;
    const distance = Math.abs(target - running);
    if (distance < closestDistance) {
      closestDistance = distance;
      splitAt = index;
    }
  }
  return { left: entries.slice(0, splitAt), right: entries.slice(splitAt) };
}

export function splitWorkbenchEntries<
  T extends { readonly speakerName: string | null; readonly text: string },
>(entries: readonly T[]): { readonly left: readonly T[]; readonly right: readonly T[] } {
  const charactersPerLine = 18;
  const leftPageLineBudget = 19;
  let usedLines = 0;
  let splitAt = entries.length;

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry) continue;
    const textLines = Math.max(1, Math.ceil(entry.text.length / charactersPerLine));
    const entryLines = textLines + (entry.speakerName === null ? 0.65 : 1.9);
    if (index > 0 && usedLines + entryLines > leftPageLineBudget) {
      splitAt = index;
      break;
    }
    usedLines += entryLines;
  }

  return { left: entries.slice(0, splitAt), right: entries.slice(splitAt) };
}

export function workbenchContinuationFitsLeft<
  T extends { readonly speakerName: string | null; readonly text: string },
  U extends { readonly speakerName: string | null; readonly text: string },
>(existing: readonly T[], continuation: readonly U[]): boolean {
  return splitWorkbenchEntries([...existing, ...continuation]).right.length === 0;
}
