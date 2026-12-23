import { useCallback, useEffect, useRef, useState } from 'react';

export type BookPageTurnDirection = 'previous' | 'next';
export type BookPageTurnCue = 'page' | 'confirm';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const PAGE_TURN_COMMIT_MS = 270;
const PAGE_TURN_FINISH_MS = 560;

export function useBookPageTurn(playCue: (cue: BookPageTurnCue) => void) {
  const [direction, setDirection] = useState<BookPageTurnDirection | null>(null);
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (commitTimer.current !== null) clearTimeout(commitTimer.current);
      if (finishTimer.current !== null) clearTimeout(finishTimer.current);
    },
    [],
  );

  const turn = useCallback(
    (nextDirection: BookPageTurnDirection, action: () => void, cue: BookPageTurnCue = 'page') => {
      if (direction !== null) return;
      playCue(cue);
      if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
        action();
        return;
      }

      setDirection(nextDirection);
      commitTimer.current = setTimeout(action, PAGE_TURN_COMMIT_MS);
      finishTimer.current = setTimeout(() => {
        setDirection(null);
        commitTimer.current = null;
        finishTimer.current = null;
      }, PAGE_TURN_FINISH_MS);
    },
    [direction, playCue],
  );

  return {
    direction,
    turning: direction !== null,
    previous: (action: () => void) => turn('previous', action),
    next: (action: () => void) => turn('next', action),
    advance: (action: () => void) => turn('next', action, 'confirm'),
  };
}
