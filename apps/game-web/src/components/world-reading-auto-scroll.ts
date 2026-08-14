import { useLayoutEffect, useRef } from 'react';

import type { WorldReadingSide } from './world-reading-flow-policy';

export function useLatestStoryAutoScroll(
  visibleBeatCount: number,
  latestSpread: boolean,
  singlePage: boolean,
  side: WorldReadingSide,
) {
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!latestSpread) return;
    const stories = singlePage
      ? [side === 'left' ? left.current : right.current]
      : [left.current, right.current];
    stories.forEach((story) => {
      if (story !== null) story.scrollTop = story.scrollHeight;
    });
  }, [latestSpread, side, singlePage, visibleBeatCount]);
  return { left, right };
}
