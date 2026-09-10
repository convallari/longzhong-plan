import type { MiniGameOutcome, MiniGameResult } from '@longzhong/contracts';
import type { CampaignWorldMiniGameView } from '@longzhong/game-runtime';

const OUTCOME_LABELS: Readonly<Record<MiniGameOutcome, string>> = {
  excellent: '大获全胜',
  success: '顺利告捷',
  partial: '得失参半',
  failed: '此役未成',
};

export function campaignMiniGameResultCopy(
  result: Pick<MiniGameResult, 'outcome' | 'score'> &
    Pick<NonNullable<CampaignWorldMiniGameView['result']>, 'metricEffect'>,
): string {
  const consequence =
    result.metricEffect === null || result.metricEffect.delta === 0
      ? null
      : result.metricEffect.delta < 0
        ? `${result.metricEffect.metricLabel}扣除 ${Math.abs(result.metricEffect.delta)}`
        : `${result.metricEffect.metricLabel}增加 ${result.metricEffect.delta}`;
  return [`战果已记入幕记：${OUTCOME_LABELS[result.outcome]}`, `得分 ${result.score}`, consequence]
    .filter((part) => part !== null)
    .join(' · ');
}
