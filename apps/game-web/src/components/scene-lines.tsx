import type { CSSProperties } from 'react';
import type { FirstSliceRuntimeLine } from '@longzhong/game-runtime';

export function SceneLines({ lines }: { readonly lines: readonly FirstSliceRuntimeLine[] }) {
  return (
    <div className="scene-lines">
      {lines.map((line, index) => (
        <p
          className={`scene-line scene-line--${line.kind} scene-line--${line.speakerName === null ? 'unspoken' : 'spoken'}`}
          key={line.lineId}
          style={{ '--reveal-order': index } as CSSProperties}
        >
          {line.speakerName !== null && <strong>{line.speakerName}</strong>}
          <span>{line.text}</span>
        </p>
      ))}
    </div>
  );
}
