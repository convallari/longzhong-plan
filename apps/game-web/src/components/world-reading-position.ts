import { useEffect, useState } from 'react';

import { moveWorldReadingPosition, type WorldReadingSide } from './world-reading-flow-policy';

const SINGLE_PAGE_QUERY = '(max-width: 900px), (orientation: portrait)';

export function useSinglePageMode(): boolean {
  const [singlePage, setSinglePage] = useState(() => window.matchMedia(SINGLE_PAGE_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(SINGLE_PAGE_QUERY);
    const update = () => setSinglePage(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return singlePage;
}

export function useReadingPosition(spreadCount: number, singlePage: boolean) {
  const [requestedSpreadIndex, setRequestedSpreadIndex] = useState(Number.MAX_SAFE_INTEGER);
  const [side, setSide] = useState<WorldReadingSide>('left');
  const lastSpreadIndex = Math.max(0, spreadCount - 1);
  const spreadIndex = Math.min(requestedSpreadIndex, lastSpreadIndex);
  const canPrevious = singlePage ? side === 'right' || spreadIndex > 0 : spreadIndex > 0;
  const canNext = singlePage
    ? side === 'left' || spreadIndex < lastSpreadIndex
    : spreadIndex < lastSpreadIndex;
  const chooseSpread = (nextIndex: number) => {
    setRequestedSpreadIndex(nextIndex === lastSpreadIndex ? Number.MAX_SAFE_INTEGER : nextIndex);
  };
  const move = (direction: 'previous' | 'next') => {
    const next = moveWorldReadingPosition(
      { spreadIndex, side },
      direction,
      spreadCount,
      singlePage,
    );
    chooseSpread(next.spreadIndex);
    setSide(next.side);
  };
  const returnToLatest = () => {
    setRequestedSpreadIndex(Number.MAX_SAFE_INTEGER);
    setSide('left');
  };
  return {
    spreadIndex,
    side,
    canPrevious,
    canNext,
    onPrevious: () => move('previous'),
    onNext: () => move('next'),
    returnToLatest,
  };
}
