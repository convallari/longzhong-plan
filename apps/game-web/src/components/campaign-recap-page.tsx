import { useEffect, useRef } from 'react';
import type {
  CampaignBookPageView,
  CampaignWorldRecapView,
  CampaignWorldRuntimeView,
} from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { BookPageTurner } from './book-page-turner';
import { CampaignSceneVisual } from './campaign-scene-visual';
import { signedGrowthDelta } from './growth-feedback';
import type { WorldReadingSide } from './world-reading-flow-policy';

type RecapBookPage = Extract<CampaignBookPageView, { readonly kind: 'recap' }>;

interface CampaignRecapPageProps {
  readonly view: CampaignWorldRuntimeView;
  readonly page: RecapBookPage;
  readonly side: WorldReadingSide;
  readonly singlePage: boolean;
  readonly busy: boolean;
  readonly message: string | null;
  readonly onRetryRecap: () => void;
  readonly onNextAct: () => void;
  readonly onGenerateBiography: () => void;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly turning: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function RecapText({ recap }: { readonly recap: CampaignWorldRecapView }) {
  if (recap.status === 'ready' && recap.text !== null)
    return <p className="recap-prose">{recap.text}</p>;
  const narrativeFacts = recap.facts.filter(
    (fact) => fact.category !== 'duty_result' && fact.category !== 'cost',
  );
  return (
    <div className="recap-fallback">
      <p>这页幕记还没写好，但已经发生的事和你的得失都在册中。</p>
      {narrativeFacts.length > 0 && (
        <ul>
          {narrativeFacts.map((fact) => (
            <li key={fact.sourceId}>{fact.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MetricLedger({
  view,
  actId,
}: {
  readonly view: CampaignWorldRuntimeView;
  readonly actId: string;
}) {
  const actEvidence = view.recentMetricEvidence.filter((item) => item.actId === actId);
  return (
    <section className="recap-metrics" aria-label="四项记录变化">
      {view.metrics.map((metric) => {
        const metricEvidence = actEvidence.filter((item) => item.metricId === metric.metricId);
        const priorValue = metricEvidence.at(0)?.priorValue ?? metric.value;
        const totalDelta = metricEvidence.reduce((total, evidence) => total + evidence.delta, 0);
        return (
          <article
            data-metric={metric.metricId}
            data-tone={totalDelta < 0 ? 'cost' : totalDelta > 0 ? 'advance' : 'steady'}
            key={metric.metricId}
          >
            <span>{metric.label}</span>
            <strong>
              {priorValue}
              <span aria-hidden="true"> → </span>
              {metric.value}
            </strong>
            {totalDelta !== 0 && <em>本幕 {signedGrowthDelta(totalDelta)}</em>}
          </article>
        );
      })}
    </section>
  );
}

function BiographyPanel({
  view,
  busy,
  onGenerate,
}: {
  readonly view: CampaignWorldRuntimeView;
  readonly busy: boolean;
  readonly onGenerate: () => void;
}) {
  if (view.biography.status === 'ready' && view.biography.text !== null) {
    return (
      <section className="biography-sheet">
        <p className="eyebrow">六幕史页</p>
        <h2>《无名亲卫小传》</h2>
        {view.biography.text.split(/\n+/u).map((paragraph, index) => (
          <p key={`${index}.${paragraph.slice(0, 12)}`}>{paragraph}</p>
        ))}
      </section>
    );
  }
  return (
    <section className="biography-pending">
      <h2>传记待写</h2>
      <p>六幕的事已经走完。还有几页幕记没有写好；待它们补全，便能把这段经历写成小传。</p>
      <button className="primary-button" type="button" disabled={busy} onClick={onGenerate}>
        {busy ? '正在整理六幕经历…' : '写成《无名亲卫小传》'}
      </button>
    </section>
  );
}

function RecapLeftPage({
  view,
  page,
  finalAct,
}: {
  readonly view: CampaignWorldRuntimeView;
  readonly page: RecapBookPage;
  readonly finalAct: boolean;
}) {
  const dutyResult = page.recap.facts.find((fact) => fact.category === 'duty_result');
  const cost = page.recap.facts.find((fact) => fact.category === 'cost');
  const metricEvidence = view.recentMetricEvidence
    .filter((item) => item.actId === page.actId)
    .slice(-6);
  return (
    <section className="recap-page recap-page--left">
      <span className="recap-status-seal" aria-hidden="true">
        {finalAct ? '六幕成卷' : '本幕收录'}
      </span>
      <div className="recap-page__visual">
        <CampaignSceneVisual visual={page.visual} />
      </div>
      <p className="chapter-number">
        {page.actLabel} · {page.actTitle}
      </p>
      <h1>{finalAct ? '博望战后评定' : '本幕幕记'}</h1>
      <RecapText recap={page.recap} />
      <section className="recap-settlement" aria-label="这一幕的所为与代价">
        <article>
          <span>你担下的事</span>
          <strong>{dutyResult?.text ?? '这一幕你担下的事，已经记下。'}</strong>
        </article>
        <article>
          <span>这一幕的代价</span>
          <strong>{cost?.text ?? '这一幕留下的代价，也一并记下。'}</strong>
        </article>
      </section>
      {page.current && (
        <>
          <MetricLedger view={view} actId={page.actId} />
          <ul className="metric-evidence-list">
            {metricEvidence.map((item) => (
              <li key={item.evidenceId}>
                <strong>
                  {item.metricLabel} {item.delta > 0 ? '+' : ''}
                  {item.delta}
                </strong>
                <span>
                  {item.reason}（现为 {item.resultingValue}）
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function recapFactTexts(recap: CampaignWorldRecapView, categories: readonly string[], limit = 2) {
  return categories
    .flatMap((category) => recap.facts.filter((fact) => fact.category === category))
    .map((fact) => fact.text)
    .filter((text, index, texts) => texts.indexOf(text) === index)
    .slice(0, limit);
}

function RecapDetailCard({
  title,
  items,
  fallback,
  tone,
}: {
  readonly title: string;
  readonly items: readonly string[];
  readonly fallback: string;
  readonly tone: 'node' | 'player' | 'relation' | 'carry';
}) {
  return (
    <article className={`recap-detail-card recap-detail-card--${tone}`}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p>{fallback}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function RecapDetailGrid({
  view,
  page,
}: {
  readonly view: CampaignWorldRuntimeView;
  readonly page: RecapBookPage;
}) {
  const openMatters = page.current
    ? view.relationships
        .flatMap((relationship) => relationship.visibleOpenMatters)
        .filter((item, index, items) => items.indexOf(item) === index)
        .slice(0, 2)
    : [];
  return (
    <section className="recap-detail-grid" aria-label="这一幕留下的事">
      <RecapDetailCard
        title="事情走到这里"
        tone="node"
        items={recapFactTexts(page.recap, ['hard_node', 'milestone'])}
        fallback="这一幕没有留下新的大事。"
      />
      <RecapDetailCard
        title="你做过的事"
        tone="player"
        items={recapFactTexts(page.recap, ['player_contribution'])}
        fallback="这一幕你担下的事，都记在左页。"
      />
      <RecapDetailCard
        title="人物留下的回响"
        tone="relation"
        items={recapFactTexts(page.recap, ['public_evaluation', 'remediation'])}
        fallback="这一幕没有留下新的人物回响，也没有需要补上的地方。"
      />
      <RecapDetailCard
        title="尚未了结"
        tone="carry"
        items={openMatters}
        fallback="眼下没有还悬着的事。"
      />
    </section>
  );
}

function RecapRightPage(props: CampaignRecapPageProps & { readonly finalAct: boolean }) {
  const recapFailed = props.page.recap.status === 'failed';
  const content = !props.page.current ? (
    <>
      <p className="eyebrow">已经收进册中</p>
      <RecapDetailGrid view={props.view} page={props.page} />
      <p className="recap-history-note">这一幕已经收进册中，后来再看，也还是这段经过。</p>
    </>
  ) : props.finalAct ? (
    <>
      <section className="six-act-review">
        <p className="eyebrow">六幕回顾</p>
        {props.view.actRecaps.map((recap, index) => (
          <article key={recap.actId}>
            <strong>第{index + 1}幕</strong>
            <p>{recap.text ?? recap.facts.map((fact) => fact.text).join('；')}</p>
          </article>
        ))}
      </section>
      <BiographyPanel view={props.view} busy={props.busy} onGenerate={props.onGenerateBiography} />
    </>
  ) : (
    <>
      <p className="eyebrow">此幕留下</p>
      <h2>历史向前，人物记得过程</h2>
      <RecapDetailGrid view={props.view} page={props.page} />
      <p className="recap-carryover-note">
        已经发生的疏漏和代价不会被补救抹去；下一幕会接着这些已经发生的事往下走。
      </p>
      <div className="recap-actions">
        {recapFailed && (
          <button
            className="secondary-button"
            type="button"
            disabled={props.busy}
            onClick={props.onRetryRecap}
          >
            再写一次幕记
          </button>
        )}
        <button
          className="primary-button"
          type="button"
          disabled={props.busy}
          onClick={props.onNextAct}
        >
          {props.busy ? '正在翻到下一幕…' : '进入下一幕'}
        </button>
      </div>
    </>
  );
  return (
    <section className="recap-page recap-page--right">
      {content}
      {props.page.current && props.message !== null && (
        <p className="status-message status-message--error" role="alert">
          {props.message}
        </p>
      )}
    </section>
  );
}

export function CampaignRecapPage(props: CampaignRecapPageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [props.page.pageId, props.view.biography.status]);
  const finalAct = props.page.actOrdinal === props.view.act.total;
  const spreadClassName = `recap-spread recap-spread--reading-${props.side}${finalAct ? ' recap-spread--final' : ''}`;
  return (
    <BookFrame label={`${props.page.actLabel}幕记`} className={spreadClassName}>
      <h1 className="sr-only" ref={headingRef} tabIndex={-1}>
        {finalAct ? '博望战后评定与无名亲卫小传' : `${props.page.actLabel}幕记`}
      </h1>
      <RecapLeftPage view={props.view} page={props.page} finalAct={finalAct} />
      <RecapRightPage {...props} finalAct={finalAct} />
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
