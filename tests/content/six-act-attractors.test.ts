import { describe, expect, it } from 'vitest';

import { SIX_ACT_HISTORY_ATTRACTORS } from '../../packages/chapter-content/src/index';

describe('six-act history attractors', () => {
  it('freezes the six-act skeleton without scripting blank-space dialogue', () => {
    expect(new Set(SIX_ACT_HISTORY_ATTRACTORS.map((item) => item.actId))).toEqual(
      new Set([
        'act1.xinye-trial',
        'act2.xushu-departure',
        'act3.two-visits',
        'act4.third-visit',
        'act5.new-command',
        'act6.bowang',
      ]),
    );
    expect(SIX_ACT_HISTORY_ATTRACTORS.every((item) => item.fixedDialogue === undefined)).toBe(true);
  });

  it('keeps the third-act ownership invariants explicit', () => {
    const act3 = SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === 'act3.two-visits');
    expect(act3.map((item) => item.attractorId)).toEqual([
      'attractor.act3.first-visit-absence',
      'attractor.act3.second-visit-absence',
      'attractor.act3.liu-bei-letter',
      'attractor.act3.decide-third-visit',
    ]);
    expect(act3.find((item) => item.attractorId.endsWith('liu-bei-letter'))?.ownerCharacterId).toBe(
      'liu-bei',
    );
  });
});
