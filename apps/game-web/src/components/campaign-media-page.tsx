import { useEffect, useRef } from 'react';
import type { CampaignBookPageView } from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { BookPageTurner } from './book-page-turner';
import { CampaignSceneVisual } from './campaign-scene-visual';
import type { WorldReadingSide } from './world-reading-flow-policy';

type MediaPage = Extract<CampaignBookPageView, { readonly kind: 'media' }>;

interface CampaignMediaPageProps {
  readonly page: MediaPage;
  readonly side: WorldReadingSide;
  readonly singlePage: boolean;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function PriorActBridge({ page }: { readonly page: MediaPage }) {
  const prior = page.priorRecap;
  if (prior === null) {
    return (
      <section className="act-intro-bridge act-intro-bridge--opening">
        <p className="eyebrow">故事起点</p>
        <h2>你从新野亲卫的第一份差事开始。</h2>
        <p>眼前的判断会被人物记住，也会成为此后六幕里可以回看的亲历。</p>
      </section>
    );
  }
  const fallback = prior.facts.map((fact) => fact.text).join('；');
  return (
    <section className="act-intro-bridge">
      <p className="eyebrow">上幕亲历</p>
      <h2>
        {prior.actLabel} · {prior.actTitle}
      </h2>
      <p>{prior.text ?? fallback}</p>
    </section>
  );
}

function MediaNarrative({ page }: { readonly page: MediaPage }) {
  return (
    <div className="campaign-media-copy">
      {page.media.narrative.map((paragraph, index) => (
        <p key={`${page.media.mediaId}.narrative.${index}`}>{paragraph}</p>
      ))}
    </div>
  );
}

export function CampaignMediaPage(props: CampaignMediaPageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const isActIntro = props.page.role === 'act_intro';
  useEffect(() => heading.current?.focus(), [props.page.pageId]);
  return (
    <BookFrame
      label={isActIntro ? `${props.page.actLabel}引入页` : `${props.page.actLabel}图文页`}
      className={`campaign-media-spread campaign-media-spread--${props.page.media.layout} campaign-media-spread--reading-${props.side} ${isActIntro ? 'campaign-media-spread--intro' : 'campaign-media-spread--story'}`}
    >
      <header className="book-toolbar">
        <div className="scene-heading">
          <span className="scene-chapter-label">
            {isActIntro ? '幕间引入' : props.page.actLabel}
          </span>
          <h1 ref={heading} className="scene-title" tabIndex={-1}>
            {props.page.actLabel} · {props.page.actTitle}
          </h1>
        </div>
      </header>
      <div className="campaign-media-layout">
        <div className="campaign-media-visual">
          <CampaignSceneVisual visual={props.page.media} />
        </div>
        <div className="campaign-media-reading">
          {isActIntro && <PriorActBridge page={props.page} />}
          <MediaNarrative page={props.page} />
          {isActIntro && (
            <button
              className="primary-button act-intro-enter"
              type="button"
              disabled={!props.canNext}
              onClick={props.onNext}
            >
              进入{props.page.actLabel}
            </button>
          )}
        </div>
      </div>
      <BookPageTurner
        folio={props.page.folio}
        singlePage={props.singlePage}
        singleSide={props.side}
        canPrevious={props.canPrevious}
        canNext={props.canNext}
        onPrevious={props.onPrevious}
        onNext={props.onNext}
      />
    </BookFrame>
  );
}
