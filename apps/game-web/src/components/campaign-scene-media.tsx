import type { CampaignWorldRuntimeView } from '@longzhong/game-runtime';

export function CampaignSceneMedia({ view }: { readonly view: CampaignWorldRuntimeView }) {
  if (view.media === null) return null;
  if (view.media.kind === 'image') {
    return (
      <figure className="scene-campaign-media media-slot">
        <img
          src={view.media.src}
          alt={view.media.alt}
          style={{ objectPosition: view.media.objectPosition }}
        />
        <figcaption>{view.media.caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="scene-campaign-media strategy-map" aria-label={view.media.alt}>
      <div className="strategy-map__route" aria-hidden="true">
        <span>敌情</span>
        <i>→</i>
        <span>诱敌</span>
        <i>→</i>
        <span>伏击</span>
        <i>→</i>
        <span>撤路</span>
      </div>
      <figcaption>{view.media.caption}</figcaption>
    </figure>
  );
}
