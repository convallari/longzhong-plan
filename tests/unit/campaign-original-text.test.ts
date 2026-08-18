import { describe, expect, it } from 'vitest';

import { CAMPAIGN_ORIGINAL_TEXTS } from '../../packages/chapter-content/src/index';

function originalForAct(actId: string) {
  return CAMPAIGN_ORIGINAL_TEXTS.find((entry) => entry.actId === actId)!;
}

describe('campaign original chapters', () => {
  it('maps every act to the complete published chapter containing it', () => {
    expect(CAMPAIGN_ORIGINAL_TEXTS.map((entry) => [entry.actId, entry.sourceChapter])).toEqual([
      ['act1.xinye-trial', '第三十六回'],
      ['act2.xushu-departure', '第三十六回'],
      ['act3.two-visits', '第三十七回'],
      ['act4.third-visit', '第三十八回'],
      ['act5.new-command', '第三十九回'],
      ['act6.bowang', '第三十九回'],
    ]);
    for (const entry of CAMPAIGN_ORIGINAL_TEXTS) {
      expect(entry.paragraphs.length).toBeGreaterThan(15);
      expect(entry).not.toHaveProperty('excerpt');
      expect(entry).not.toHaveProperty('unlockAttractorId');
    }
  });

  it('keeps both acts sharing one chapter on the same source snapshot', () => {
    expect(originalForAct('act1.xinye-trial').paragraphs).toBe(
      originalForAct('act2.xushu-departure').paragraphs,
    );
    expect(originalForAct('act5.new-command').paragraphs).toBe(
      originalForAct('act6.bowang').paragraphs,
    );
  });

  it('contains the defining beginning-to-end material for every covered act', () => {
    const textFor = (actId: string) => originalForAct(actId).paragraphs.join('');
    expect(textFor('act1.xinye-trial')).toContain('八门金锁阵');
    expect(textFor('act2.xushu-departure')).toContain('此人不可屈致');
    expect(textFor('act3.two-visits')).toContain('愿借纸笔作一书');
    expect(textFor('act4.third-visit')).toContain('将军既不相弃，愿效犬马之劳');
    expect(textFor('act5.new-command')).toContain('乞假剑印');
    expect(textFor('act6.bowang')).toContain('初出茅庐第一功');
  });
});
