import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameAction } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_INTENT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  INTENT_FIXTURES,
  applyAccepted,
  buildGateDutyState,
  buildIncidentState,
  buildQuestionState,
  choose,
  confirmIntent,
} from './first-slice-domain-fixtures';

describe('third-visit scene and soft-gate guards', () => {
  it('rejects a Zhang Fei response before the fixed historical setup', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    expect(
      decideFirstSliceAction(initial, confirmIntent(INTENT_FIXTURES.order, 'command.guard.early'))
        .accepted,
    ).toBe(false);
  });

  it('rejects an ActionId paired with a different IntentId', () => {
    const action = parseGameAction({
      type: 'confirm_intent',
      clientActionId: 'command.guard.mismatch',
      actionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
      intentId: FIRST_SLICE_INTENT_IDS.reserveJudgment,
    });
    expect(decideFirstSliceAction(buildQuestionState(), action).accepted).toBe(false);
  });

  it('treats silence as a valid response but rejects a second mutually exclusive response', () => {
    const state = buildGateDutyState(INTENT_FIXTURES.silence);
    expect(state.confirmedFacts['fact.act4.confirmed-zhangfei-intent']).toBe(
      INTENT_FIXTURES.silence.intentId,
    );
    expect(
      decideFirstSliceAction(state, confirmIntent(INTENT_FIXTURES.guard, 'command.guard.second'))
        .accepted,
    ).toBe(false);
  });

  it('accepts only incident methods belonging to the selected duty', () => {
    const state = buildIncidentState(
      INTENT_FIXTURES.order,
      FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
    );
    const wrong = decideFirstSliceAction(
      state,
      choose(FIRST_SLICE_ACTION_IDS.perimeterCheckTrail, 'command.guard.wrong-incident'),
    );
    expect(wrong.accepted).toBe(false);
    const right = applyAccepted(
      state,
      choose(FIRST_SLICE_ACTION_IDS.quietCalmByHand, 'command.guard.right-incident'),
    );
    expect(right.accepted).toBe(true);
  });

  it('rejects historical continuation actions outside their owning scenes', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    for (const [index, actionId] of [
      FIRST_SLICE_ACTION_IDS.continueToAwakening,
      FIRST_SLICE_ACTION_IDS.continueToDeparture,
    ].entries()) {
      expect(
        decideFirstSliceAction(initial, choose(actionId, `command.guard.continue.${index}`))
          .accepted,
      ).toBe(false);
    }
  });
});
