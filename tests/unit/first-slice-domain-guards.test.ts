import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_INTENT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  INTENT_FIXTURES,
  action,
  applyAccepted,
  buildGateDutyState,
  buildGateWatchState,
  choose,
  confirmIntent,
} from './first-slice-domain-fixtures';

describe('third-visit scene and intent guards', () => {
  it('rejects gate duty before the approach action has assigned it', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    const decision = decideFirstSliceAction(
      initial,
      confirmIntent(INTENT_FIXTURES.order, 'command.guard.intent-too-early'),
    );

    expect(decision.accepted).toBe(false);
    expect(decision.state).toBe(initial);
  });

  it('rejects an ActionId paired with the wrong IntentId', () => {
    const state = buildGateWatchState();
    const decision = decideFirstSliceAction(
      state,
      action(
        {
          type: 'confirm_intent',
          actionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
          intentId: FIRST_SLICE_INTENT_IDS.reserveJudgment,
        },
        'command.guard.mismatched-intent',
      ),
    );

    expect(decision.accepted).toBe(false);
    expect(decision.events).toEqual([]);
  });

  it('rejects a second mutually exclusive intent under a new command', () => {
    const state = buildGateDutyState(INTENT_FIXTURES.order);
    const decision = decideFirstSliceAction(
      state,
      confirmIntent(INTENT_FIXTURES.guard, 'command.guard.second-intent'),
    );

    expect(decision.accepted).toBe(false);
    expect(decision.state).toBe(state);
  });

  it('rejects a second gate-duty action after the scene advances', () => {
    const first = applyAccepted(
      buildGateDutyState(INTENT_FIXTURES.guard),
      choose(FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter, 'command.guard.duty.first'),
    );
    const second = decideFirstSliceAction(
      first.state,
      choose(FIRST_SLICE_ACTION_IDS.holdPosition, 'command.guard.duty.second'),
    );

    expect(second.accepted).toBe(false);
    expect(second.state).toBe(first.state);
  });

  it('rejects continuation actions outside their owning scene', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);

    [
      FIRST_SLICE_ACTION_IDS.continueToAwakening,
      FIRST_SLICE_ACTION_IDS.continueToDeparture,
    ].forEach((actionId, index) => {
      const decision = decideFirstSliceAction(
        initial,
        choose(actionId, `command.guard.continue.${index}`),
      );
      expect(decision.accepted).toBe(false);
      expect(decision.state).toBe(initial);
    });
  });
});
