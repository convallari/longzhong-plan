import { describe, expect, it } from 'vitest';

import { splitWorldEventsByLeftCapacity } from '../../apps/game-web/src/components/world-reading-flow-policy';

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

    expect(splitWorldEventsByLeftCapacity(entries)).toEqual({ left: entries, right: [] });
  });

  it('moves only whole later entries to the right after the left-page capacity is used', () => {
    const entries = [
      event('甲'.repeat(70), '乙'.repeat(30)),
      event('丙'.repeat(65), '丁'.repeat(25)),
      event('戊'.repeat(90), '己'.repeat(30)),
    ];

    const split = splitWorldEventsByLeftCapacity(entries);

    expect(split.left).toEqual(entries.slice(0, 2));
    expect(split.right).toEqual(entries.slice(2));
  });

  it('keeps an oversized first entry intact on the left page', () => {
    const entries = [event('长'.repeat(600)), event('后续条目')];

    expect(splitWorldEventsByLeftCapacity(entries)).toEqual({
      left: entries.slice(0, 1),
      right: entries.slice(1),
    });
  });
});
