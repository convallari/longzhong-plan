import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CHARACTER_CONTINUITY,
  SIX_ACT_CHARACTER_PROFILES,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '../../packages/chapter-content/src/index';

const HARD_ATTRACTOR_IDS = [
  'attractor.act2.xushu-leaves',
  'attractor.act4.kongming-serves',
  'attractor.act6.bowang-victory',
] as const;

function expectThreeHardAttractors(): void {
  expect(
    SIX_ACT_HISTORY_ATTRACTORS.filter((attractor) => attractor.strength === 'hard').map(
      (attractor) => attractor.attractorId,
    ),
  ).toEqual(HARD_ATTRACTOR_IDS);
  expect(
    SIX_ACT_HISTORY_ATTRACTORS.filter((attractor) => attractor.strength !== 'hard').every(
      (attractor) => attractor.strength === 'elastic',
    ),
  ).toBe(true);
}

describe('six-act history attractors', () => {
  it('reserves hard history strength for the three campaign outcomes', expectThreeHardAttractors);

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

  it('gives every attractor owner a fixed profile and every act an entry/exit contract', () => {
    const profileIds = new Set(SIX_ACT_CHARACTER_PROFILES.map((profile) => profile.characterId));
    const ownerIds = SIX_ACT_HISTORY_ATTRACTORS.flatMap((attractor) =>
      attractor.ownerCharacterId === null ? [] : [attractor.ownerCharacterId],
    );
    expect(ownerIds.every((ownerId) => profileIds.has(ownerId))).toBe(true);
    expect(SIX_ACT_CHARACTER_CONTINUITY.map((contract) => contract.actId)).toEqual([
      'act1.xinye-trial',
      'act2.xushu-departure',
      'act3.two-visits',
      'act4.third-visit',
      'act5.new-command',
      'act6.bowang',
    ]);
    expect(
      SIX_ACT_CHARACTER_CONTINUITY.every((contract) =>
        contract.characters.every(
          (character) =>
            profileIds.has(character.characterId) && character.exitObligations.length > 0,
        ),
      ),
    ).toBe(true);
    expect(
      SIX_ACT_CHARACTER_PROFILES.find((profile) => profile.characterId === 'zhang-fei'),
    ).toMatchObject({
      persona: expect.stringContaining('并非无谋'),
      baseRelationToPlayer: expect.stringContaining('不是张飞预设的兄弟或朋友'),
      speechStyle: expect.arrayContaining([expect.stringContaining('少作圆融长论')]),
      reactionTraits: expect.arrayContaining([expect.stringContaining('部属')]),
    });
    expect(
      SIX_ACT_CHARACTER_PROFILES.every(
        (profile) =>
          profile.values.length >= 2 &&
          profile.taboos.length >= 2 &&
          profile.speechStyle.length >= 2 &&
          profile.reactionTraits.length >= 2,
      ),
    ).toBe(true);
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
