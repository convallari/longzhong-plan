export interface WorldReadingEntry {
  readonly beats: readonly {
    readonly beatIndex: number;
    readonly kind: string;
    readonly text: string;
    readonly sceneBoundaryKey?: string;
    readonly scenePresentation?: unknown;
  }[];
  readonly sceneBoundaryKey?: string;
  readonly scenePresentation?: unknown;
}

export type WorldReadingFragment<T extends WorldReadingEntry> = Omit<T, 'beats'> & {
  readonly beatIndex: number;
  readonly kind: string;
  readonly lineKind?: string;
  readonly speakerName?: string | null;
  readonly speakerDelivery?: string | null;
  readonly text: string;
  readonly eventBeats: T['beats'];
  readonly sceneBoundaryKey?: string;
  readonly scenePresentation?: unknown;
};

export function splitWorldReadingEntries<T extends WorldReadingEntry>(
  entries: readonly T[],
  concealedBeat: { readonly eventId: string; readonly fromIndex: number } | null = null,
): readonly WorldReadingFragment<T>[] {
  return entries.flatMap((entry) => {
    const eventId = 'eventId' in entry && typeof entry.eventId === 'string' ? entry.eventId : null;
    return entry.beats
      .filter(
        (beat) =>
          concealedBeat === null ||
          eventId !== concealedBeat.eventId ||
          beat.beatIndex < concealedBeat.fromIndex,
      )
      .map((beat) => {
        const sceneBoundaryKey = beat.sceneBoundaryKey ?? entry.sceneBoundaryKey;
        const scenePresentation = beat.scenePresentation ?? entry.scenePresentation;
        return {
          ...entry,
          ...beat,
          eventBeats: entry.beats,
          ...(sceneBoundaryKey === undefined ? {} : { sceneBoundaryKey }),
          ...(scenePresentation === undefined ? {} : { scenePresentation }),
        };
      });
  });
}

export function splitPlayerWorldReadingEntries<T extends WorldReadingEntry>(
  entries: readonly T[],
  concealedBeat: { readonly eventId: string; readonly fromIndex: number } | null = null,
): readonly WorldReadingFragment<T>[] {
  return splitWorldReadingEntries(entries, concealedBeat).filter((beat) => beat.kind !== 'system');
}

function takeScene<T extends { readonly sceneBoundaryKey?: string }>(
  entries: readonly T[],
  startAt: number,
): { readonly entries: readonly T[]; readonly nextIndex: number } {
  let nextIndex = startAt;
  const boundaryKey = entries[startAt]?.sceneBoundaryKey;
  while (nextIndex < entries.length) {
    const entry = entries[nextIndex];
    if (entry === undefined) break;
    if (nextIndex > startAt && entry.sceneBoundaryKey !== boundaryKey) break;
    nextIndex += 1;
  }
  return { entries: entries.slice(startAt, nextIndex), nextIndex };
}

export interface WorldReadingSpread<T> {
  readonly left: readonly T[];
  readonly right: readonly T[];
}

/**
 * Resolves page chrome from the scene represented by the current spread. The right leaf is the
 * fixed interaction surface, so a narrow-screen turn to an empty right reading column keeps the
 * left leaf's scene context instead of jumping to the latest world context.
 */
export function presentationForReadingPosition<
  TPresentation,
  T extends {
    readonly scenePresentation: TPresentation;
  },
>(
  spread: WorldReadingSpread<T>,
  side: WorldReadingSide,
  latestPresentation: TPresentation,
  singlePage: boolean,
): TPresentation {
  const visibleEvents = singlePage
    ? side === 'right' && spread.right.length > 0
      ? spread.right
      : spread.left
    : [...spread.left, ...spread.right];
  return visibleEvents.at(-1)?.scenePresentation ?? latestPresentation;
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

export function paginateWorldEvents<T extends { readonly sceneBoundaryKey?: string }>(
  entries: readonly T[],
): readonly WorldReadingSpread<T>[] {
  if (entries.length === 0) return [{ left: [], right: [] }];
  const spreads: WorldReadingSpread<T>[] = [];
  let nextIndex = 0;
  while (nextIndex < entries.length) {
    const scene = takeScene(entries, nextIndex);
    spreads.push({ left: scene.entries, right: [] });
    nextIndex = scene.nextIndex;
  }
  return spreads;
}
