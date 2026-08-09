import { describe, expect, it } from 'vitest';
import { parseStableId } from '../../packages/contracts/src/index';
import type { FirstSliceRuntimeOption } from '../../packages/game-runtime/src/index';

import {
  shouldLeadWithFreeText,
  visiblePageTurns,
} from '../../apps/game-web/src/components/player-interaction-policy';

function option(kind: FirstSliceRuntimeOption['kind']): FirstSliceRuntimeOption {
  return { kind } as FirstSliceRuntimeOption;
}

describe('player-first presentation policy', () => {
  it('hides fake pagination and exposes only an actually reachable page turn', () => {
    expect(
      visiblePageTurns({
        spreadId: parseStableId<'ContentSpreadId'>('spread.test.only', 'test.spreadId'),
        index: 0,
        count: 1,
        canPrevious: false,
        canNext: false,
      }),
    ).toEqual({ show: false, previous: false, next: false });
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
    expect(shouldLeadWithFreeText('disabled', freeText, [option('expression')])).toBe(false);
    expect(shouldLeadWithFreeText('available', freeText, [option('continue')])).toBe(false);
    expect(shouldLeadWithFreeText('available', null, [option('expression')])).toBe(false);
  });
});
