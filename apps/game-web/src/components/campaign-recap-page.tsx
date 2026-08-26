import { useEffect, useRef } from 'react';
import type {
  CampaignBookPageView,
  CampaignWorldRecapView,
  CampaignWorldRuntimeView,
} from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { BookPageTurner } from './book-page-turner';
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
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function RecapText({ recap }: { readonly recap: CampaignWorldRecapView }) {
  if (recap.status === 'ready' && recap.text !== null)
    return <p className="recap-prose">{recap.text}</p>;
  return (
    <div className="recap-fallback">
      <p>幕记尚未成文，已确认的事实和结算已经安全保存。</p>
      <ul>
        {recap.facts.map((fact) => (
          <li key={fact.sourceId}>{fact.text}</li>
        ))}
      </ul>
    </div>
  );
}

function MetricLedger({ view }: { readonly view: CampaignWorldRuntimeView }) {
  const actEvidence = view.recentMetricEvidence.filter((item) => item.actId === view.act.actId);
  return (
    <section className="recap-metrics" aria-label="四项指标结算">
      {view.metrics.map((metric) => (
        <article key={metric.metricId}>
          <span>{metric.label}</span>
          <strong>
            {actEvidence.find((item) => item.metricId === metric.metricId)?.priorValue ??
              metric.value}
            <span aria-hidden="true"> → </span>
            {metric.value}
          </strong>
        </article>
      ))}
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
  return (
    <section className="recap-page recap-page--left">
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
          <MetricLedger view={view} />
          <ul className="metric-evidence-list">
            {view.recentMetricEvidence.slice(-6).map((item) => (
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

export function CampaignRecapPage(props: CampaignRecapPageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [props.page.pageId, props.view.biography.status]);
  const finalAct = props.page.actOrdinal === props.view.act.total;
  const recapFailed = props.page.recap.status === 'failed';
  const spreadClassName = `recap-spread recap-spread--reading-${props.side}`;
  const rightPage = !props.page.current ? (
    <section className="recap-history-note">
      <p className="eyebrow">已经收入史页</p>
      <h2>这一页的内容不会随当前幕重排</h2>
      <p>继续向后翻可回到后来发生的现场；翻到全书末页后才会恢复当前操作。</p>
    </section>
  ) : finalAct ? (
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
      <p className="eyebrow">职责已经兑现</p>
      <h2>历史向前，人物记得过程</h2>
      <p>原有疏漏和已经发生的代价不会被补救抹去；下一幕会带着这些事实继续。</p>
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
    <BookFrame label={`${props.page.actLabel}幕记`} className={spreadClassName}>
      <h1 className="sr-only" ref={headingRef} tabIndex={-1}>
        {finalAct ? '博望战后评定与无名亲卫小传' : `${props.page.actLabel}幕记`}
      </h1>
      <RecapLeftPage view={props.view} page={props.page} finalAct={finalAct} />
      <section className="recap-page recap-page--right">
        {rightPage}
        {props.page.current && props.message !== null && (
          <p className="status-message status-message--error" role="alert">
            {props.message}
          </p>
        )}
      </section>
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
