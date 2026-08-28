import type { CampaignWorldMetricEvidenceView } from '@longzhong/game-runtime';

const METRIC_MARKS: Record<CampaignWorldMetricEvidenceView['metricId'], string> = {
  insight: '察',
  execution: '行',
  coordination: '合',
  integrity: '信',
};

export function signedGrowthDelta(delta: number): string {
  return `${delta > 0 ? '+' : ''}${delta}`;
}

function growthTone(delta: number): 'advance' | 'cost' {
  return delta >= 0 ? 'advance' : 'cost';
}

export function GrowthFeedbackMoment({
  evidence,
}: {
  readonly evidence: CampaignWorldMetricEvidenceView;
}) {
  const signedDelta = signedGrowthDelta(evidence.delta);
  const tone = growthTone(evidence.delta);
  return (
    <div
      className="growth-feedback-moment"
      data-metric={evidence.metricId}
      data-tone={tone}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="sr-only">
        {evidence.metricLabel}
        {signedDelta}，{evidence.reason}
      </span>
      <div className="growth-feedback-moment__paper" aria-hidden="true">
        <span className="growth-feedback-moment__seal">{METRIC_MARKS[evidence.metricId]}</span>
        <span className="growth-feedback-moment__copy">
          <span className="growth-feedback-moment__result">
            <strong>{evidence.metricLabel}</strong>
            <b>{signedDelta}</b>
            <em>{tone === 'advance' ? '亲历落印' : '代价留痕'}</em>
          </span>
          <span className="growth-feedback-moment__reason">{evidence.reason}</span>
        </span>
        <span className="growth-feedback-moment__ink" />
      </div>
    </div>
  );
}

export function GrowthEvidenceLedgerEntry({
  evidence,
  newest = false,
}: {
  readonly evidence: CampaignWorldMetricEvidenceView;
  readonly newest?: boolean;
}) {
  return (
    <article
      className="growth-ledger-entry"
      data-metric={evidence.metricId}
      data-tone={growthTone(evidence.delta)}
    >
      <span className="growth-ledger-entry__seal" aria-hidden="true">
        {METRIC_MARKS[evidence.metricId]}
      </span>
      <div className="growth-ledger-entry__body">
        <div className="growth-ledger-entry__result">
          <strong>{evidence.metricLabel}</strong>
          <span>
            {evidence.priorValue}
            <i aria-hidden="true"> → </i>
            {evidence.resultingValue}
          </span>
          <em>{signedGrowthDelta(evidence.delta)}</em>
          {newest && <small>新近落印</small>}
        </div>
        <p>{evidence.reason}</p>
      </div>
    </article>
  );
}
