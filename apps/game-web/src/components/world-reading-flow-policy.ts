export interface WorldReadingEntry {
  readonly text: string;
  readonly observableAction: string | null;
}

const LEFT_PAGE_CHARACTERS_PER_LINE = 17;
const LEFT_PAGE_ACTION_CHARACTERS_PER_LINE = 19;
const LEFT_PAGE_LINE_BUDGET = 19;
const RIGHT_PAGE_CHARACTERS_PER_LINE = 29;
const RIGHT_PAGE_ACTION_CHARACTERS_PER_LINE = 31;
const RIGHT_PAGE_LINE_BUDGET = 16;
const ENTRY_CHROME_LINES = 2.5;

interface PageMeasure {
  readonly charactersPerLine: number;
  readonly actionCharactersPerLine: number;
  readonly lineBudget: number;
}

const LEFT_PAGE_MEASURE: PageMeasure = {
  charactersPerLine: LEFT_PAGE_CHARACTERS_PER_LINE,
  actionCharactersPerLine: LEFT_PAGE_ACTION_CHARACTERS_PER_LINE,
  lineBudget: LEFT_PAGE_LINE_BUDGET,
};

const RIGHT_PAGE_MEASURE: PageMeasure = {
  charactersPerLine: RIGHT_PAGE_CHARACTERS_PER_LINE,
  actionCharactersPerLine: RIGHT_PAGE_ACTION_CHARACTERS_PER_LINE,
  lineBudget: RIGHT_PAGE_LINE_BUDGET,
};

function estimatedLines(entry: WorldReadingEntry, measure: PageMeasure): number {
  const textLines = Math.max(1, Math.ceil(entry.text.length / measure.charactersPerLine));
  const actionLines =
    entry.observableAction === null
      ? 0
      : Math.max(1, Math.ceil(entry.observableAction.length / measure.actionCharactersPerLine));
  return textLines + actionLines + ENTRY_CHROME_LINES;
}

function takePage<T extends WorldReadingEntry>(
  entries: readonly T[],
  startAt: number,
  measure: PageMeasure,
): { readonly entries: readonly T[]; readonly nextIndex: number } {
  let usedLines = 0;
  let nextIndex = startAt;
  while (nextIndex < entries.length) {
    const entry = entries[nextIndex];
    if (entry === undefined) break;
    const nextLines = estimatedLines(entry, measure);
    if (nextIndex > startAt && usedLines + nextLines > measure.lineBudget) break;
    usedLines += nextLines;
    nextIndex += 1;
  }
  return { entries: entries.slice(startAt, nextIndex), nextIndex };
}

export interface WorldReadingSpread<T> {
  readonly left: readonly T[];
  readonly right: readonly T[];
}

export type WorldReadingSide = 'left' | 'right';

export interface WorldReadingPosition {
  readonly spreadIndex: number;
  readonly side: WorldReadingSide;
}

export function moveWorldReadingPosition(
  position: WorldReadingPosition,
  direction: 'previous' | 'next',
  spreadCount: number,
  singlePage: boolean,
): WorldReadingPosition {
  const lastSpreadIndex = Math.max(0, spreadCount - 1);
  const spreadIndex = Math.min(Math.max(0, position.spreadIndex), lastSpreadIndex);
  if (!singlePage) {
    const delta = direction === 'previous' ? -1 : 1;
    return {
      spreadIndex: Math.min(lastSpreadIndex, Math.max(0, spreadIndex + delta)),
      side: position.side,
    };
  }
  if (direction === 'previous') {
    if (position.side === 'right') return { spreadIndex, side: 'left' };
    if (spreadIndex > 0) return { spreadIndex: spreadIndex - 1, side: 'right' };
    return { spreadIndex, side: 'left' };
  }
  if (position.side === 'left') return { spreadIndex, side: 'right' };
  if (spreadIndex < lastSpreadIndex) return { spreadIndex: spreadIndex + 1, side: 'left' };
  return { spreadIndex, side: 'right' };
}

export function paginateWorldEvents<T extends WorldReadingEntry>(
  entries: readonly T[],
): readonly WorldReadingSpread<T>[] {
  if (entries.length === 0) return [{ left: [], right: [] }];
  const spreads: WorldReadingSpread<T>[] = [];
  let nextIndex = 0;
  while (nextIndex < entries.length) {
    const left = takePage(entries, nextIndex, LEFT_PAGE_MEASURE);
    const right = takePage(entries, left.nextIndex, RIGHT_PAGE_MEASURE);
    spreads.push({ left: left.entries, right: right.entries });
    nextIndex = right.nextIndex;
  }
  return spreads;
}
