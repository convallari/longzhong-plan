import {
  CAMPAIGN_ORIGINAL_TEXTS,
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

import {
  playerFacingCampaignMetricReason,
  playerFacingCampaignText,
} from './campaign-player-language';

export const METRIC_LABELS = {
  insight: '洞察',
  execution: '身手',
  coordination: '协同',
  integrity: '信义',
} as const;

export function recapViews(state: WorldState) {
  return state.campaign.actSummaries.map((summary) => {
    const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === summary.actId);
    if (definition === undefined) throw new Error('Campaign recap act definition is missing');
    return {
      actId: summary.actId,
      actLabel: definition.label,
      actTitle: definition.title,
      actOrdinal: definition.ordinal,
      status: summary.status,
      text: summary.text === null ? null : recapSummaryText(state, summary.actId, summary.text),
      facts: summary.facts.map((fact) => ({
        sourceId: fact.sourceId,
        category: fact.category,
        text: recapFactText(state, fact),
      })),
    };
  });
}

function recapSummaryText(state: WorldState, actId: string, text: string): string {
  const localized = state.campaign.metricEvidence
    .filter((evidence) => evidence.actId === actId)
    .reduce(
      (current, evidence) =>
        current
          .split(evidence.reason)
          .join(playerFacingCampaignMetricReason(state, evidence.evidenceId, evidence.reason)),
      text,
    );
  return playerFacingCampaignText(
    localized,
    '这一幕的经过已经收进册中；你的所为和得失都列在下方。',
  );
}

function recapFactText(
  state: WorldState,
  fact: { readonly sourceId: string; readonly category: string; readonly text: string },
): string {
  if (fact.category === 'metric_change' && fact.sourceId.startsWith('summary-source.metric.')) {
    const evidenceId = `metric-evidence.${fact.sourceId.slice('summary-source.metric.'.length)}`;
    const evidence = state.campaign.metricEvidence.find((item) => item.evidenceId === evidenceId);
    if (evidence !== undefined) {
      return `${playerFacingCampaignMetricReason(state, evidence.evidenceId, evidence.reason)}：${
        METRIC_LABELS[evidence.metricId]
      }${evidence.delta > 0 ? '+' : ''}${evidence.delta}，变化后${evidence.resultingValue}。`;
    }
  }
  return playerFacingCampaignText(fact.text, '这一幕的经过已经收进册中。');
}

export function historyViews(state: WorldState) {
  return state.attractors
    .filter((item) => item.status === 'satisfied')
    .map((item) => ({
      attractorId: item.attractorId,
      title:
        SIX_ACT_HISTORY_ATTRACTORS.find((definition) => definition.attractorId === item.attractorId)
          ?.label ?? '已经发生的历史事件',
    }));
}

export function originalTextViews(state: WorldState) {
  return CAMPAIGN_ORIGINAL_TEXTS.filter((entry) => entry.actId === state.actId).map((entry) => ({
    originalTextId: entry.originalTextId,
    actId: entry.actId,
    title: entry.title,
    scopeNote: entry.scopeNote,
    paragraphs: entry.paragraphs,
    sourceWork: entry.sourceWork,
    sourceChapter: entry.sourceChapter,
    sourceChapterTitle: entry.sourceChapterTitle,
    sourceEdition: entry.sourceEdition,
    sourceUrl: entry.sourceUrl,
  }));
}
