import { describe, expect, it } from 'vitest';

import {
  FIRST_SLICE_CONTENT_VERSION,
  FIRST_VERTICAL_SLICE_CONTENT,
  parseChapterContentBundle,
} from '../../packages/chapter-content/src/index';

function rawBundle(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(FIRST_VERTICAL_SLICE_CONTENT)) as Record<string, unknown>;
}

describe('draft-005 player-led third-visit content bundle', () => {
  it('declares the time-displaced player, nine domain scenes, and versioned interaction content', () => {
    const content = FIRST_VERTICAL_SLICE_CONTENT;
    expect(content.schemaVersion).toBe(5);
    expect(content.presentation.schemaVersion).toBe(6);
    expect(content.contentVersion).toBe('draft-005');
    expect(FIRST_SLICE_CONTENT_VERSION).toBe('draft-005');
    expect(content.entrySceneId).toBe('scene.act4.memory-awakening');
    expect(content.scenes).toHaveLength(9);
    expect(content.playerContext.roleDisplays).toEqual([
      { roleId: 'role.time-displaced-household-guard', label: '没有留名的刘备亲卫' },
    ]);
  });

  it('declares stable generic candidates for optional questions, required response, duties, and incidents', () => {
    const options = FIRST_VERTICAL_SLICE_CONTENT.choiceSets.flatMap((set) => set.options);
    expect(new Set(options.map((option) => option.candidateId)).size).toBe(options.length);
    expect(options.map((option) => option.kind)).toEqual(
      expect.arrayContaining(['expression', 'question', 'action', 'continue']),
    );
    expect(
      options
        .filter((option) => option.kind === 'expression' || option.kind === 'question')
        .every((option) => option.selectionId?.startsWith('intent.')),
    ).toBe(true);
    expect(
      options
        .filter((option) => option.kind === 'action' || option.kind === 'continue')
        .every((option) => option.selectionId === null),
    ).toBe(true);
    expect(
      options.filter((option) => option.actionId.startsWith('action.act4.incident.')),
    ).toHaveLength(7);
    expect(
      FIRST_VERTICAL_SLICE_CONTENT.presentation.phases
        .filter((phase) => phase.interactionWindow.freeText)
        .every((phase) => phase.interactionWindow.fallbackCandidateId !== null),
    ).toBe(true);
  });

  it('keeps the original fixed chain and the player outside Liu Bei and Kongming private counsel', () => {
    const text = FIRST_VERTICAL_SLICE_CONTENT.lines.map((line) => line.text).join('\n');
    expect(text).toContain('三弟休得胡来');
    expect(text).toContain('屋后始终没有火光');
    expect(text).toContain('先生已经醒了');
    expect(text).toContain('正在整衣');
    expect(text).toContain('愿先生开示安定之策');
    expect(text).toContain('孔明约定次日同归新野');
    expect(text).toContain('众从者仍留在外侧');
  });

  it('records future-origin disclosure as an unresolved claim rather than future truth', () => {
    expect(FIRST_VERTICAL_SLICE_CONTENT.playerContext.matterDisplays).toEqual([
      expect.objectContaining({ matterId: 'matter.zhangfei.future-origin-claim' }),
    ]);
    const claimLines = FIRST_VERTICAL_SLICE_CONTENT.lines.filter((line) =>
      line.lineId.includes('future'),
    );
    expect(claimLines.map((line) => line.text).join(' ')).toContain('没看见半点凭据');
    expect(claimLines.map((line) => line.text).join(' ')).not.toContain('博望坡');
  });

  it('contains none of the superseded delivery, anonymous meeting, courtyard, or ordinary-role IDs', () => {
    const serialized = JSON.stringify(FIRST_VERTICAL_SLICE_CONTENT);
    for (const forbidden of [
      'anonymous',
      'courtyard',
      'sealed-scroll',
      'delivery-preparation',
      'role.liu-bei-household-guard',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe('chapter content strict parsing', () => {
  it('rejects unknown fields and unsupported bundle versions', () => {
    expect(() => parseChapterContentBundle({ ...rawBundle(), hiddenRule: true })).toThrow(
      /unknown fields/,
    );
    expect(() => parseChapterContentBundle({ ...rawBundle(), schemaVersion: 2 })).toThrow(
      /Unsupported chapter content schema version/,
    );
  });

  it('rejects duplicate candidates and invalid selection kinds', () => {
    const duplicate = rawBundle();
    const choiceSets = duplicate.choiceSets as Array<Record<string, unknown>>;
    const firstOptions = choiceSets[0]!.options as Array<Record<string, unknown>>;
    const secondOptions = choiceSets[1]!.options as Array<Record<string, unknown>>;
    secondOptions[0]!.candidateId = firstOptions[0]!.candidateId;
    expect(() => parseChapterContentBundle(duplicate)).toThrow(/globally unique/);

    const invalid = rawBundle();
    const invalidOptions = (invalid.choiceSets as Array<Record<string, unknown>>)[0]!
      .options as Array<Record<string, unknown>>;
    invalidOptions[0]!.selectionId = 'intent.invalid';
    expect(() => parseChapterContentBundle(invalid)).toThrow(/must be null/);
  });
});
