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
  scenePlate = false,
}: {
  readonly visual: CampaignWorldMediaView;
  readonly scenePlate?: boolean;
}) {
  const layoutClass = `scene-visual-figure--${visual.layout}`;
  if (visual.kind === 'image') {
    return (
      <figure className={`scene-visual-figure scene-visual-figure--image ${layoutClass}`}>
        <img
          src={visual.src}
          alt={visual.alt}
          style={{ objectPosition: scenePlate ? 'center top' : visual.objectPosition }}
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
  return (
    <figure
      className={`scene-visual-figure scene-visual-figure--strategy ${layoutClass}`}
      aria-label={visual.alt}
    >
      <StrategyRoute />
      <figcaption>{visual.caption}</figcaption>
    </figure>
  );
}
