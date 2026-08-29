import { useLayoutEffect, useRef } from 'react';

export function useLatestStoryAutoScroll(visibleBeatCount: number, latestSpread: boolean) {
  const story = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!latestSpread) return;
    if (story.current !== null) story.current.scrollTop = story.current.scrollHeight;
  }, [latestSpread, visibleBeatCount]);
  return story;
}
