import type { FirstSliceRuntimeLine } from '@longzhong/game-runtime';

export function SceneLines({ lines }: { readonly lines: readonly FirstSliceRuntimeLine[] }) {
  return (
    <div className="scene-lines">
      {lines.map((line) => (
        <p className={`scene-line scene-line--${line.kind}`} key={line.lineId}>
          {line.speakerName !== null && <strong>{line.speakerName}</strong>}
          <span>{line.text}</span>
        </p>
      ))}
    </div>
  );
}
