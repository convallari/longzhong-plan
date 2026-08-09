import { useEffect, useState } from 'react';

const CHARACTERS_PER_TICK = 2;
const TICK_MS = 24;

function reducedMotionPreferred(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function ProgressiveText({ text }: { readonly text: string }) {
  const [visibleCharacters, setVisibleCharacters] = useState(() =>
    reducedMotionPreferred() ? text.length : 0,
  );

  useEffect(() => {
    if (reducedMotionPreferred()) {
      setVisibleCharacters(text.length);
      return undefined;
    }
    setVisibleCharacters(0);
    const timer = globalThis.setInterval(() => {
      setVisibleCharacters((current) => {
        const next = Math.min(text.length, current + CHARACTERS_PER_TICK);
        if (next === text.length) globalThis.clearInterval(timer);
        return next;
      });
    }, TICK_MS);
    return () => globalThis.clearInterval(timer);
  }, [text]);

  const complete = visibleCharacters >= text.length;
  return (
    <span className="progressive-copy">
      <span aria-hidden="true">{text.slice(0, visibleCharacters)}</span>
      {!complete && (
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
