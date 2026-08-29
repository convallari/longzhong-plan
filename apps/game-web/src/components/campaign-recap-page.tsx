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
      <p>幕记尚未成文，已确认的事实和结算已经安全保存。</p>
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
    <section className="recap-metrics" aria-label="四项指标结算">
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
      <p>六幕史实已结算。系统会先补齐尚未成文的幕记，再据已保存事实写成小传。</p>
      <button className="primary-button" type="button" disabled={busy} onClick={onGenerate}>
        {busy ? '正在核对六幕史页…' : '生成《无名亲卫小传》'}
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
      <section className="recap-settlement" aria-label="职责与代价结算">
        <article>
          <span>职责结果</span>
          <strong>{dutyResult?.text ?? '职责结果已按本幕证据冻结。'}</strong>
        </article>
        <article>
          <span>实际代价</span>
          <strong>{cost?.text ?? '实际代价已按本幕证据冻结。'}</strong>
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
    <section className="recap-detail-grid" aria-label="幕记事实分类">
      <RecapDetailCard
        title="关键节点"
        tone="node"
        items={recapFactTexts(page.recap, ['hard_node', 'milestone'])}
        fallback="本幕没有新增历史硬节点。"
      />
      <RecapDetailCard
        title="亲卫所为"
        tone="player"
        items={recapFactTexts(page.recap, ['player_contribution'])}
        fallback="本幕职责结果见左页结算。"
      />
      <RecapDetailCard
        title="人物与补救"
        tone="relation"
        items={recapFactTexts(page.recap, ['public_evaluation', 'remediation'])}
        fallback="本幕没有新增人物评定或补救记录。"
      />
      <RecapDetailCard
        title="带入下一幕"
        tone="carry"
        items={openMatters}
        fallback="没有尚待处理的公开事项。"
      />
    </section>
  );
}

function RecapRightPage(props: CampaignRecapPageProps & { readonly finalAct: boolean }) {
  const recapFailed = props.page.recap.status === 'failed';
  const content = !props.page.current ? (
    <>
      <p className="eyebrow">已经收入史页</p>
      <RecapDetailGrid view={props.view} page={props.page} />
      <p className="recap-history-note">这一幕的结算已经冻结，不会随当前幕重排。</p>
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
      <p className="eyebrow">结算明细</p>
      <h2>历史向前，人物记得过程</h2>
      <RecapDetailGrid view={props.view} page={props.page} />
      <p className="recap-carryover-note">
        原有疏漏和已经发生的代价不会被补救抹去；下一幕只会承接这些已确认事实。
      </p>
      <div className="recap-actions">
        {recapFailed && (
          <button
            className="secondary-button"
            type="button"
            disabled={props.busy}
            onClick={props.onRetryRecap}
          >
            重试幕记成文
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
