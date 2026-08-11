import { describe, expect, it } from 'vitest';

import {
  moveWorldReadingPosition,
  paginateWorldEvents,
} from '../../apps/game-web/src/components/world-reading-flow-policy';

interface TestEvent {
  readonly text: string;
  readonly observableAction: string | null;
}

function event(text: string, observableAction: string | null = null): TestEvent {
  return { text, observableAction };
}

describe('third-act world reading flow', () => {
  it('keeps short consecutive entries on the left page instead of balancing both pages', () => {
    const entries = [
      event('刘备命人备马。'),
      event('你回答已经备齐随行之物。'),
      event('关羽查看了门外的马匹。'),
    ];

    expect(paginateWorldEvents(entries)[0]).toEqual({ left: entries, right: [] });
  });

  it('moves only whole later entries to the right after the left-page capacity is used', () => {
    const entries = [
      event('甲'.repeat(70), '乙'.repeat(30)),
      event('丙'.repeat(65), '丁'.repeat(25)),
      event('戊'.repeat(90), '己'.repeat(30)),
    ];

    const split = paginateWorldEvents(entries)[0];

    expect(split?.left).toEqual(entries.slice(0, 2));
    expect(split?.right).toEqual(entries.slice(2));
  });

  it('keeps an oversized first entry intact on the left page', () => {
    const entries = [event('长'.repeat(600)), event('后续条目')];

    expect(paginateWorldEvents(entries)[0]).toEqual({
      left: entries.slice(0, 1),
      right: entries.slice(1),
    });
  });

  it('creates real consecutive spreads without dropping or splitting an event', () => {
    const entries = Array.from({ length: 9 }, (_, index) =>
      event(`${index}`.repeat(80), `${index}`.repeat(32)),
    );

    const spreads = paginateWorldEvents(entries);

    expect(spreads.length).toBeGreaterThan(1);
    expect(spreads.flatMap((spread) => [...spread.left, ...spread.right])).toEqual(entries);
    expect(spreads.every((spread) => spread.left.length + spread.right.length > 0)).toBe(true);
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
