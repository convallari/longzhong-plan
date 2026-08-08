import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import type { GameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_REWARD_TIERS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from './first-slice-domain-fixtures';

function choose(state: GameState, actionId: string, commandId: string) {
  return applyAccepted(state, action({ type: 'choose', actionId }, commandId)).state;
}

function preparationState(): GameState {
  return choose(
    createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION),
    FIRST_SLICE_ACTION_IDS.acceptDelivery,
    'command.guard.preparation',
  );
}

describe('act 3 scene and one-shot guards', () => {
  it('rejects delivery procedure before selecting material', () => {
    const state = preparationState();
    const decision = decideFirstSliceAction(
      state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.leaveWithServant },
        'command.guard.procedure-before-material',
      ),
    );

    expect(decision.accepted).toBe(false);
    expect(decision.state).toBe(state);
  });

  it('rejects a second material and a second primary intent', () => {
    const withMaterial = choose(
      preparationState(),
      FIRST_SLICE_ACTION_IDS.selectLocalConditions,
      'command.guard.material.first',
    );
    const secondMaterial = decideFirstSliceAction(
      withMaterial,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.selectRecentBattle },
        'command.guard.material.second',
      ),
    );
    expect(secondMaterial.accepted).toBe(false);

    const encounter = choose(
      withMaterial,
      FIRST_SLICE_ACTION_IDS.verifyReceipt,
      'command.guard.encounter',
    );
    const confirmed = applyAccepted(
      encounter,
      action(
        {
          type: 'confirm_intent',
          actionId: FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
          intentId: 'intent.answer.grounded-observation',
        },
        'command.guard.intent.first',
      ),
    ).state;
    const secondIntent = decideFirstSliceAction(
      confirmed,
      action(
        {
          type: 'confirm_intent',
          actionId: FIRST_SLICE_ACTION_IDS.answerRoleBounded,
          intentId: 'intent.answer.role-bounded',
        },
        'command.guard.intent.second',
      ),
    );
    expect(secondIntent.accepted).toBe(false);
  });

  it('rejects report and correction actions after their scene has closed', () => {
    const state = buildAct4EntryFixture('f2');
    const secondReport = decideFirstSliceAction(
      state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportAccuratePrivate },
        'command.guard.report.second',
      ),
    );
    const correctionWithoutInflation = decideFirstSliceAction(
      state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.correctInflatedReport },
        'command.guard.correction.outside-scene',
      ),
    );

    expect(secondReport.accepted).toBe(false);
    expect(correctionWithoutInflation.accepted).toBe(false);
  });
});

describe('act 4 route and duty guards', () => {
  it('resolves the ungrounded encounter through the independent F1 route', () => {
    const decision = applyAccepted(
      buildAct4EntryFixture('f1'),
      courtyardAction('command.guard.f1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );

    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier]).toBe(
      FIRST_SLICE_REWARD_TIERS.recognized,
    );
  });

  it('rejects repeat and handover before the sealed scroll is accepted', () => {
    const reward = applyAccepted(
      buildAct4EntryFixture('f3-candidate'),
      courtyardAction('command.guard.reward', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    ).state;
    const repeat = decideFirstSliceAction(
      reward,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction },
        'command.guard.repeat-before-accept',
      ),
    );
    const deliver = decideFirstSliceAction(
      reward,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.deliverSealedScroll },
        'command.guard.deliver-before-accept',
      ),
    );

    expect(repeat.accepted).toBe(false);
    expect(deliver.accepted).toBe(false);
  });
});
