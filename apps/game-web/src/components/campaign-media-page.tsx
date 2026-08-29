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
  readonly turning: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function NewActSituation({ page }: { readonly page: MediaPage }) {
  return (
    <section className="campaign-media-copy act-transition-section act-transition-section--situation">
      <span className="act-transition-section__mark" aria-hidden="true">
        新墨
      </span>
      <h2 className="act-transition-section__heading">新幕局势</h2>
      {page.media.narrative.map((paragraph, index) => (
        <p key={`${page.media.mediaId}.narrative.${index}`}>{paragraph}</p>
      ))}
    </section>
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
          <div className="campaign-media-reading-flow">
            <NewActSituation page={props.page} />
          </div>
          {isActIntro && (
            <button
              className="primary-button act-intro-enter"
              type="button"
              disabled={!props.canNext || props.turning}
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
        turning={props.turning}
        onPrevious={props.onPrevious}
        onNext={props.onNext}
      />
    </BookFrame>
  );
}
