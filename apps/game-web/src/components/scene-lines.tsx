import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { FirstSliceRuntimeLine } from '@longzhong/game-runtime';

import { ProgressiveText } from './progressive-text';
import { buildReadingTimeline } from './reading-flow-policy';

export function SceneLines({
  lines,
  instant = false,
}: {
  readonly lines: readonly FirstSliceRuntimeLine[];
  readonly instant?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const revealed = instant || showAll;
  const signature = lines.map((line) => line.lineId).join('|');
  const timeline = useMemo(() => buildReadingTimeline(lines), [lines]);
  useEffect(() => setShowAll(false), [signature]);
  return (
    <div className={`scene-lines${revealed ? ' scene-lines--revealed' : ''}`}>
      {lines.map((line, index) => (
        <p
          className={`scene-line scene-line--${line.kind} scene-line--${line.speakerName === null ? 'unspoken' : 'spoken'}`}
          key={line.lineId}
          style={
            { '--reveal-delay': `${timeline.beats[index]?.startDelayMs ?? 0}ms` } as CSSProperties
          }
        >
          {line.speakerName !== null && <strong>{line.speakerName}</strong>}
          {line.kind === 'dialogue' ? (
            <ProgressiveText
              text={line.text}
              startDelayMs={timeline.beats[index]?.startDelayMs ?? 0}
              {...(timeline.beats[index]?.characterIntervalMs === null ||
              timeline.beats[index]?.characterIntervalMs === undefined
                ? {}
                : { characterIntervalMs: timeline.beats[index].characterIntervalMs })}
              instant={revealed}
              showSkip={false}
            />
          ) : (
            <span>{line.text}</span>
          )}
        </p>
      ))}
      {!revealed && timeline.totalMs >= 1_800 && (
        <button
          className="text-button scene-lines__reveal"
          type="button"
          onClick={() => setShowAll(true)}
        >
          显示全部文字
        </button>
      )}
    </div>
  );
}
