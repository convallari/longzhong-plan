import { useEffect, useRef } from 'react';
import type { CampaignBookPageView, CampaignWorldRecapView } from '@longzhong/game-runtime';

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

const HARD_NODE_CATEGORIES = ['hard_node', 'milestone'] as const;
const DYNAMIC_IMPACT_CATEGORIES = [
  'player_contribution',
  'duty_result',
  'remediation',
  'public_evaluation',
  'cost',
  'metric_change',
] as const;

function factsByPriority(
  recap: CampaignWorldRecapView,
  categories: readonly string[],
  limit: number,
) {
  return categories
    .flatMap((category) => recap.facts.filter((fact) => fact.category === category))
    .filter((fact, index, facts) => facts.findIndex((item) => item.text === fact.text) === index)
    .slice(0, limit);
}

function TransitionFactList({
  facts,
  fallback,
}: {
  readonly facts: ReturnType<typeof factsByPriority>;
  readonly fallback: string;
}) {
  if (facts.length === 0) return <p>{fallback}</p>;
  return (
    <ul className="act-transition-facts">
      {facts.map((fact) => (
        <li key={fact.sourceId}>{fact.text}</li>
      ))}
    </ul>
  );
}

function ActTransitionBridge({ page }: { readonly page: MediaPage }) {
  const prior = page.priorRecap;
  if (prior === null) {
    return (
      <section className="act-intro-bridge act-intro-bridge--opening">
        <span className="act-transition-section__mark" aria-hidden="true">
          起笔
        </span>
        <p className="eyebrow">故事起点</p>
        <h2>你从新野亲卫的第一份差事开始。</h2>
        <p>眼前的判断会被人物记住，也会成为此后六幕里可以回看的亲历。</p>
      </section>
    );
  }
  const hardNodes = factsByPriority(prior, HARD_NODE_CATEGORIES, 2);
  const dynamicImpacts = factsByPriority(prior, DYNAMIC_IMPACT_CATEGORIES, 3);
  return (
    <section className="act-intro-bridge">
      <h2>
        {prior.actLabel} · {prior.actTitle}
      </h2>
      <article className="act-transition-section act-transition-section--hard">
        <span className="act-transition-section__mark" aria-hidden="true">
          已定
        </span>
        <p className="eyebrow">历史节点</p>
        <TransitionFactList
          facts={hardNodes}
          fallback="上一幕的确定性结算已经冻结，并将继续约束此后的历史。"
        />
      </article>
      <article className="act-transition-section act-transition-section--impact">
        <span className="act-transition-section__mark" aria-hidden="true">
          续写
        </span>
        <p className="eyebrow">真实影响</p>
        <TransitionFactList
          facts={dynamicImpacts}
          fallback="上一幕没有产生需要另行提示的动态影响。"
        />
      </article>
    </section>
  );
}

function NewActSituation({ page }: { readonly page: MediaPage }) {
  return (
    <section className="campaign-media-copy act-transition-section act-transition-section--situation">
      <span className="act-transition-section__mark" aria-hidden="true">
        新墨
      </span>
      <p className="eyebrow">新幕局势</p>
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
          <div className="campaign-media-reading-scroll">
            {isActIntro && <ActTransitionBridge page={props.page} />}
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
