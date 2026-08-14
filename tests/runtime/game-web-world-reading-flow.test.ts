import { describe, expect, it } from 'vitest';

import {
  moveWorldReadingPosition,
  paginateWorldEvents,
  presentationForReadingPosition,
  splitPlayerWorldReadingEntries,
  splitWorldReadingEntries,
} from '../../apps/game-web/src/components/world-reading-flow-policy';

interface TestEvent {
  readonly beats: readonly {
    readonly beatIndex: number;
    readonly kind: 'dialogue' | 'stage_direction' | 'system';
    readonly text: string;
  }[];
  readonly sceneBoundaryKey?: string;
}

function event(text: string, actionText: string | null = null): TestEvent {
  return {
    beats: [
      { beatIndex: 0, kind: 'dialogue', text },
      ...(actionText === null
        ? []
        : [{ beatIndex: 1, kind: 'stage_direction' as const, text: actionText }]),
    ],
  };
}

// The policy deliberately groups pagination, scene-boundary and narrow-leaf invariants.
// eslint-disable-next-line max-lines-per-function
describe('third-act world reading flow', () => {
  it('uses the latest event context on the leaf being read instead of the latest world context', () => {
    const oldPresentation = { title: '草庐外' };
    const newPresentation = { title: '隆中归途' };
    const spread = {
      left: [{ ...event('旧页记录'), scenePresentation: oldPresentation }],
      right: [{ ...event('新页记录'), scenePresentation: newPresentation }],
    };

    expect(presentationForReadingPosition(spread, 'left', newPresentation, true)).toBe(
      oldPresentation,
    );
    expect(presentationForReadingPosition(spread, 'right', oldPresentation, true)).toBe(
      newPresentation,
    );
    expect(presentationForReadingPosition(spread, 'left', oldPresentation, false)).toBe(
      newPresentation,
    );
    expect(
      presentationForReadingPosition(
        { left: spread.left, right: [] },
        'right',
        newPresentation,
        true,
      ),
    ).toBe(oldPresentation);
  });

  it('keeps short consecutive entries on the left page instead of balancing both pages', () => {
    const entries = [
      event('刘备命人备马。'),
      event('你回答已经备齐随行之物。'),
      event('关羽查看了门外的马匹。'),
    ];

    expect(paginateWorldEvents(entries)[0]).toEqual({ left: entries, right: [] });
  });

  it('keeps a long scene on one stable left-page reading surface', () => {
    const entries = [
      event('甲'.repeat(70), '乙'.repeat(30)),
      event('丙'.repeat(65), '丁'.repeat(25)),
      event('戊'.repeat(90), '己'.repeat(30)),
    ];
    const fragments = splitWorldReadingEntries(entries);

    const spreads = paginateWorldEvents(fragments);
    const split = spreads[0]!;

    expect(spreads).toHaveLength(1);
    expect(split.left).toEqual(fragments);
    expect(split.right).toEqual([]);
  });

  it('preserves the exact order of typed narration, speech, and action fragments', () => {
    const oldPresentation = { title: '卧龙岗下' };
    const newPresentation = { title: '草庐外' };
    const source = {
      beats: [
        { beatIndex: 0, kind: 'stage_direction' as const, text: '山风掠过田畴。' },
        { beatIndex: 1, kind: 'dialogue' as const, text: '多谢老丈指路。' },
        {
          beatIndex: 2,
          kind: 'stage_direction' as const,
          text: '一行人来到草庐外。',
          sceneBoundaryKey: 'cottage',
          scenePresentation: newPresentation,
        },
      ],
      eventId: 'event.world.1',
      sceneBoundaryKey: 'foothill',
      scenePresentation: oldPresentation,
    };

    expect(splitWorldReadingEntries([source])).toEqual([
      expect.objectContaining({
        eventId: 'event.world.1',
        beatIndex: 0,
        kind: 'stage_direction',
        text: '山风掠过田畴。',
        sceneBoundaryKey: 'foothill',
        scenePresentation: oldPresentation,
      }),
      expect.objectContaining({
        eventId: 'event.world.1',
        beatIndex: 1,
        kind: 'dialogue',
        text: '多谢老丈指路。',
        sceneBoundaryKey: 'foothill',
        scenePresentation: oldPresentation,
      }),
      expect.objectContaining({
        eventId: 'event.world.1',
        beatIndex: 2,
        kind: 'stage_direction',
        text: '一行人来到草庐外。',
        sceneBoundaryKey: 'cottage',
        scenePresentation: newPresentation,
      }),
    ]);
  });

  it('keeps system evidence out of the player reading flow without matching its wording', () => {
    const source = {
      eventId: 'event.world.evidence',
      beats: [
        { beatIndex: 0, kind: 'dialogue' as const, text: '我只报告亲眼所见。' },
        { beatIndex: 1, kind: 'system' as const, text: '任意系统评定文字。' },
        { beatIndex: 2, kind: 'stage_direction' as const, text: '徐庶点头记下。' },
      ],
    };

    expect(splitPlayerWorldReadingEntries([source]).map((beat) => beat.text)).toEqual([
      '我只报告亲眼所见。',
      '徐庶点头记下。',
    ]);
    expect(splitWorldReadingEntries([source]).map((beat) => beat.text)).toContain(
      '任意系统评定文字。',
    );
  });

  it('keeps one accepted text as one semantic block regardless of length', () => {
    const source = {
      ...event('先核对礼单。再查看马匹。随后等候命令。'.repeat(20)),
      eventId: 'event.world.short-sentences',
    };

    expect(splitWorldReadingEntries([source])).toHaveLength(1);
  });

  it('keeps oversized legacy entries in the same scene scroll instead of inventing a page turn', () => {
    const entries = [event('长'.repeat(600)), event('后续条目')];

    expect(paginateWorldEvents(entries)[0]).toEqual({
      left: entries,
      right: [],
    });
  });

  it('does not repaginate a scene when more events arrive', () => {
    const entries = Array.from({ length: 9 }, (_, index) =>
      event(`${index}`.repeat(80), `${index}`.repeat(32)),
    );
    const before = paginateWorldEvents(entries.slice(0, 5));

    const after = paginateWorldEvents(entries);

    expect(before).toHaveLength(1);
    expect(after).toHaveLength(1);
    expect(after[0]).toEqual({ left: entries, right: [] });
  });

  it('starts a new spread when the historical scene context changes', () => {
    const cottage = { ...event('柴门内始终无人应答。'), sceneBoundaryKey: 'first-cottage' };
    const returnRoad = { ...event('一行人踏上归途。'), sceneBoundaryKey: 'first-return-road' };

    expect(paginateWorldEvents([cottage, returnRoad])).toEqual([
      { left: [cottage], right: [] },
      { left: [returnRoad], right: [] },
    ]);
  });

  it('keeps one empty spread so page controls and input remain stable before the first event', () => {
    expect(paginateWorldEvents([])).toEqual([{ left: [], right: [] }]);
  });

  it('turns a narrow single leaf forward to the right leaf and back to the left leaf', () => {
    const left = { spreadIndex: 0, side: 'left' as const };
    const right = moveWorldReadingPosition(left, 'next', 1, true);
    expect(right).toEqual({ spreadIndex: 0, side: 'right' });
    expect(moveWorldReadingPosition(right, 'previous', 1, true)).toEqual(left);
  });

  it('moves between complete spreads on a wide screen', () => {
    expect(moveWorldReadingPosition({ spreadIndex: 0, side: 'left' }, 'next', 2, false)).toEqual({
      spreadIndex: 1,
      side: 'left',
    });
  });
});
