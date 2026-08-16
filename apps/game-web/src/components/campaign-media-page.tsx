import { useEffect, useRef } from 'react';
import type { CampaignBookPageView } from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { BookPageTurner } from './book-page-turner';
import { useSinglePageMode } from './world-reading-position';

type MediaPage = Extract<CampaignBookPageView, { readonly kind: 'media' }>;

interface CampaignMediaPageProps {
  readonly page: MediaPage;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function MediaFigure({ page }: { readonly page: MediaPage }) {
  if (page.media.kind === 'image') {
    return (
      <figure className="campaign-media-leaf">
        <img
          src={page.media.src}
          alt={page.media.alt}
          style={{ objectPosition: page.media.objectPosition }}
        />
        <figcaption>{page.media.caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="campaign-media-leaf strategy-map" aria-label={page.media.alt}>
      <div className="strategy-map__route" aria-hidden="true">
        <span>敌情</span>
        <i>→</i>
        <span>诱敌</span>
        <i>→</i>
        <span>伏击</span>
        <i>→</i>
        <span>撤路</span>
      </div>
      <figcaption>{page.media.caption}</figcaption>
    </figure>
  );
}

export function CampaignMediaPage(props: CampaignMediaPageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const singlePage = useSinglePageMode();
  useEffect(() => heading.current?.focus(), [props.page.pageId]);
  return (
    <BookFrame
      label={`${props.page.actLabel}插图页`}
      className={`campaign-media-spread campaign-media-spread--${props.page.media.layout}`}
    >
      <header className="book-toolbar">
        <div className="scene-heading">
          <span className="scene-chapter-label">
            {props.page.actLabel} · {props.page.actTitle}
          </span>
          <h1 ref={heading} className="scene-title" tabIndex={-1}>
            {props.page.actTitle}
          </h1>
        </div>
      </header>
      <div className="campaign-media-layout">
        <MediaFigure page={props.page} />
      </div>
      <BookPageTurner
        folio={props.page.folio}
        singlePage={singlePage}
        canPrevious={props.canPrevious}
        canNext={props.canNext}
        onPrevious={props.onPrevious}
        onNext={props.onNext}
      />
    </BookFrame>
  );
}
