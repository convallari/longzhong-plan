import { useEffect, useState } from 'react';

import { AI_SPEECH_START_DELAY_MS, DIALOGUE_CHARACTER_INTERVAL_MS } from './reading-flow-policy';

function reducedMotionPreferred(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function ProgressiveText({
  text,
  startDelayMs = AI_SPEECH_START_DELAY_MS,
  characterIntervalMs = DIALOGUE_CHARACTER_INTERVAL_MS,
  instant = false,
  showSkip = true,
  onComplete,
}: {
  readonly text: string;
  readonly startDelayMs?: number;
  readonly characterIntervalMs?: number;
  readonly instant?: boolean;
  readonly showSkip?: boolean;
  readonly onComplete?: () => void;
}) {
  const [visibleCharacters, setVisibleCharacters] = useState(() =>
    reducedMotionPreferred() || instant ? text.length : 0,
  );

  useEffect(() => {
    if (reducedMotionPreferred() || instant) {
      setVisibleCharacters(text.length);
      return undefined;
    }
    setVisibleCharacters(0);
    let interval: ReturnType<typeof globalThis.setInterval> | undefined;
    const start = globalThis.setTimeout(() => {
      interval = globalThis.setInterval(() => {
        setVisibleCharacters((current) => {
          const next = Math.min(text.length, current + 1);
          if (next === text.length && interval !== undefined) globalThis.clearInterval(interval);
          return next;
        });
      }, characterIntervalMs);
    }, startDelayMs);
    return () => {
      globalThis.clearTimeout(start);
      if (interval !== undefined) globalThis.clearInterval(interval);
    };
  }, [characterIntervalMs, instant, startDelayMs, text]);

  const complete = visibleCharacters >= text.length;
  useEffect(() => {
    if (complete) onComplete?.();
  }, [complete, onComplete]);
  return (
    <span className="progressive-copy">
      <span aria-hidden="true">{text.slice(0, visibleCharacters)}</span>
      {!complete && showSkip && (
        <button
          className="text-button progressive-copy__skip"
          type="button"
          onClick={() => setVisibleCharacters(text.length)}
        >
          显示全文
        </button>
      )}
    </span>
  );
}
