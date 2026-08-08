import { describe, expect, it } from 'vitest';

import {
  FIRST_SLICE_ACTION_IDS,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import { projectFirstSliceView } from '../../packages/game-runtime/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from '../unit/first-slice-domain-fixtures';

const routes = [
  ['f0', 'line.act4.reveal.zhuge.f0'],
  ['f1', 'line.act4.reveal.zhuge.f1'],
  ['f2', 'line.act4.reveal.zhuge.f2'],
  ['f3-candidate', 'line.act4.reveal.zhuge.f3'],
  ['repair', 'line.act4.reveal.zhuge.repair'],
  ['keep-claim', 'line.act4.reveal.zhuge.keep-claim'],
] as const;

describe('first-slice presentation projection', () => {
  it.each(routes)('selects the frozen identity-reveal variant for %s', (fixtureId, lineId) => {
    const entry = buildAct4EntryFixture(fixtureId);
    const reveal = applyAccepted(
      entry,
      courtyardAction(
        `command.runtime.projection.${fixtureId}`,
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );

    const view = projectFirstSliceView(reveal.state);

    expect(view.lines.map((line) => line.lineId)).toContain(lineId);
    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal,
    ]);
  });

  it('filters content options through the domain instead of treating declarations as rules', () => {
    const entry = buildAct4EntryFixture('f2');
    const reveal = applyAccepted(
      entry,
      courtyardAction(
        'command.runtime.projection.f2',
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );
    const reward = applyAccepted(
      reveal.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal },
        'command.runtime.projection.reward',
      ),
    );

    const view = projectFirstSliceView(reward.state);

    expect(view.options).toEqual([]);
    expect(view.completion).toBe('ordinary_route_complete');
    expect(
      decideFirstSliceAction(
        reward.state,
        action(
          { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptSealedScroll },
          'command.runtime.projection.hidden',
        ),
      ).accepted,
    ).toBe(false);
  });
});
