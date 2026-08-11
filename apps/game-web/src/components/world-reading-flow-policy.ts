export interface WorldReadingEntry {
  readonly text: string;
  readonly observableAction: string | null;
}

const LEFT_PAGE_CHARACTERS_PER_LINE = 17;
const LEFT_PAGE_ACTION_CHARACTERS_PER_LINE = 19;
const LEFT_PAGE_LINE_BUDGET = 19;
const ENTRY_CHROME_LINES = 2.5;

function estimatedLines(entry: WorldReadingEntry): number {
  const textLines = Math.max(1, Math.ceil(entry.text.length / LEFT_PAGE_CHARACTERS_PER_LINE));
  const actionLines =
    entry.observableAction === null
      ? 0
      : Math.max(
          1,
          Math.ceil(entry.observableAction.length / LEFT_PAGE_ACTION_CHARACTERS_PER_LINE),
        );
  return textLines + actionLines + ENTRY_CHROME_LINES;
}

export function splitWorldEventsByLeftCapacity<T extends WorldReadingEntry>(
  entries: readonly T[],
): { readonly left: readonly T[]; readonly right: readonly T[] } {
  let usedLines = 0;
  let splitAt = entries.length;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry === undefined) continue;
    const nextLines = estimatedLines(entry);
    if (index > 0 && usedLines + nextLines > LEFT_PAGE_LINE_BUDGET) {
      splitAt = index;
      break;
    }
    usedLines += nextLines;
  }
  return { left: entries.slice(0, splitAt), right: entries.slice(splitAt) };
}
