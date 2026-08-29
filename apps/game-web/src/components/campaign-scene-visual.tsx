import type { CampaignWorldMediaView } from '@longzhong/game-runtime';

function StrategyRoute() {
  return (
    <div className="scene-visual-strategy" aria-hidden="true">
      <span>敌情</span>
      <i>→</i>
      <span>诱敌</span>
      <i>→</i>
      <span>伏击</span>
      <i>→</i>
      <span>撤路</span>
    </div>
  );
}

export function CampaignSceneVisual({
  visual,
  background = false,
}: {
  readonly visual: CampaignWorldMediaView;
  readonly background?: boolean;
}) {
  const layoutClass = `scene-visual-figure--${visual.layout}`;
  if (visual.kind === 'image') {
    return (
      <figure className={`scene-visual-figure scene-visual-figure--image ${layoutClass}`}>
        <img
          src={visual.src}
          alt={visual.alt}
          style={{ objectPosition: background ? 'center top' : visual.objectPosition }}
        />
        <figcaption>{visual.caption}</figcaption>
      </figure>
    );
  }
  if (visual.kind === 'placeholder') {
    return (
      <figure
        className={`scene-visual-figure scene-visual-placeholder ${layoutClass}`}
        aria-label={visual.alt}
      >
        <div className="scene-visual-placeholder__landscape" aria-hidden="true">
          <span className="scene-visual-placeholder__label">正式插图待入册</span>
          <span className="scene-visual-placeholder__sun" />
          <span className="scene-visual-placeholder__ridge scene-visual-placeholder__ridge--far" />
          <span className="scene-visual-placeholder__ridge scene-visual-placeholder__ridge--near" />
        </div>
        <figcaption>{visual.caption}</figcaption>
      </figure>
    );
  }
  const hasBackdrop = visual.backdrop !== undefined;
  return (
    <figure
      className={`scene-visual-figure scene-visual-figure--strategy ${layoutClass}${hasBackdrop ? ' scene-visual-figure--strategy-with-backdrop' : ''}`}
      aria-label={visual.alt}
    >
      {visual.backdrop !== undefined && (
        <img
          className="scene-visual-strategy__backdrop"
          src={visual.backdrop.src}
          alt=""
          style={{ objectPosition: visual.backdrop.objectPosition }}
        />
      )}
      <div className="scene-visual-strategy__diagram">
        <StrategyRoute />
      </div>
      <figcaption>{visual.caption}</figcaption>
    </figure>
  );
}
