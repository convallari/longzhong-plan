import { describe, expect, it } from 'vitest';

import { MINIGAME_OUTCOMES } from '../../packages/contracts/src/index';
import { campaignMiniGameResultCopy } from '../../apps/game-web/src/components/campaign-minigame-result-copy';

describe('campaign mini-game result copy', () => {
  it.each([
    ['excellent', 96, 8, '战果已记入幕记：大获全胜 · 得分 96 · 协同增加 8'],
    ['success', 72, 5, '战果已记入幕记：顺利告捷 · 得分 72 · 协同增加 5'],
    ['partial', 51, -3, '战果已记入幕记：得失参半 · 得分 51 · 协同扣除 3'],
    ['failed', 0, -5, '战果已记入幕记：此役未成 · 得分 0 · 协同扣除 5'],
  ] as const)(
    'renders %s as player-facing Chinese with its consequence',
    (outcome, score, delta, expected) => {
      expect(
        campaignMiniGameResultCopy({
          outcome,
          score,
          metricEffect: { metricId: 'coordination', metricLabel: '协同', delta },
        }),
      ).toBe(expected);
    },
  );

  it('does not invent a metric consequence when a scenario has none', () => {
    expect(campaignMiniGameResultCopy({ outcome: 'success', score: 72, metricEffect: null })).toBe(
      '战果已记入幕记：顺利告捷 · 得分 72',
    );
  });

  it('never exposes the internal outcome vocabulary', () => {
    for (const outcome of MINIGAME_OUTCOMES) {
      const copy = campaignMiniGameResultCopy({ outcome, score: 50, metricEffect: null });

      expect(copy).not.toContain(outcome);
    }
  });
});
