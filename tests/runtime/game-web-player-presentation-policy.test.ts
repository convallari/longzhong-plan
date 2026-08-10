import { describe, expect, it } from 'vitest';
import { parseStableId } from '../../packages/contracts/src/index';
import type { FirstSliceRuntimeOption } from '../../packages/game-runtime/src/index';

import {
  shouldLeadWithFreeText,
  visiblePageTurns,
} from '../../apps/game-web/src/components/player-interaction-policy';
import {
  DIALOGUE_CHARACTER_INTERVAL_MS,
  buildReadingTimeline,
  readingStreamKey,
  shouldScheduleIdleReaction,
} from '../../apps/game-web/src/components/reading-flow-policy';

function option(kind: FirstSliceRuntimeOption['kind']): FirstSliceRuntimeOption {
  return { kind, fallback: kind !== 'continue' } as FirstSliceRuntimeOption;
}

describe('player-first presentation policy', () => {
  it('keeps the page-turn dock visible while disabling directions that are not reachable', () => {
    expect(
      visiblePageTurns({
        spreadId: parseStableId<'ContentSpreadId'>('spread.test.only', 'test.spreadId'),
        index: 0,
        count: 1,
        canPrevious: false,
        canNext: false,
      }),
    ).toEqual({ show: true, previous: false, next: false });
    expect(
      visiblePageTurns({
        spreadId: parseStableId<'ContentSpreadId'>('spread.test.first', 'test.spreadId'),
        index: 0,
        count: 2,
        canPrevious: false,
        canNext: true,
      }),
    ).toEqual({ show: true, previous: false, next: true });
  });

  it('leads with free text only when the player can really submit it', () => {
    const freeText = { maxLength: 280, prompt: '写下想说或想做的事。' };
    expect(shouldLeadWithFreeText('available', freeText, [option('expression')])).toBe(true);
    expect(
      shouldLeadWithFreeText('disabled', freeText, [
        { kind: 'expression', fallback: true } as FirstSliceRuntimeOption,
      ]),
    ).toBe(true);
    expect(shouldLeadWithFreeText('available', freeText, [option('continue')])).toBe(false);
    expect(shouldLeadWithFreeText('available', null, [option('expression')])).toBe(false);
  });
});

describe('continuous reading policy', () => {
  it('gives spoken lines readable character pacing and clear paragraph gaps', () => {
    const timeline = buildReadingTimeline([
      { kind: 'narration', text: '山风从林间吹过。' },
      { kind: 'dialogue', text: '俺也去问的是你，想清楚了便直说。' },
      { kind: 'narration', text: '马匹在身后轻轻踏地。' },
    ]);
    expect(timeline.beats[1]!.startDelayMs - timeline.beats[0]!.startDelayMs).toBeGreaterThan(
      1_000,
    );
    expect(timeline.beats[1]!.characterIntervalMs).toBe(DIALOGUE_CHARACTER_INTERVAL_MS);
    expect(timeline.beats[2]!.startDelayMs - timeline.beats[1]!.startDelayMs).toBeGreaterThan(
      2_000,
    );
  });

  it('schedules presence only after true inactivity and never over a draft or active response', () => {
    expect(
      shouldScheduleIdleReaction({
        hasIdle: true,
        busy: false,
        interactionKind: 'idle',
        draft: '',
      }),
    ).toBe(true);
    expect(
      shouldScheduleIdleReaction({
        hasIdle: true,
        busy: false,
        interactionKind: 'idle',
        draft: '我想问…',
      }),
    ).toBe(false);
    expect(
      shouldScheduleIdleReaction({ hasIdle: true, busy: true, interactionKind: 'idle', draft: '' }),
    ).toBe(false);
    expect(
      shouldScheduleIdleReaction({
        hasIdle: true,
        busy: false,
        interactionKind: 'ambient',
        draft: '',
      }),
    ).toBe(false);
  });

  it('accumulates only a stay scene and starts a fresh reading stream after a real turn', () => {
    expect(
      readingStreamKey({
        transition: 'stay',
        continuityId: 'continuity.cottage',
        spreadId: 'spread.incident',
      }),
    ).toBe('continuity.cottage');
    expect(
      readingStreamKey({
        transition: 'turn',
        continuityId: 'continuity.counsel',
        spreadId: 'spread.counsel-road',
      }),
    ).toBe('spread.counsel-road');
  });
});
