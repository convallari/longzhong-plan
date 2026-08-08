import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_SCENE_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from './first-slice-domain-fixtures';

function choose(actionId: string, commandId: string) {
  return action({ type: 'choose', actionId }, commandId);
}

function preparationState() {
  const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  const authorized = applyAccepted(
    initial,
    choose(FIRST_SLICE_ACTION_IDS.acceptDelivery, 'command.presentation.authorized'),
  );
  return applyAccepted(
    authorized.state,
    choose(FIRST_SLICE_ACTION_IDS.selectLocalConditions, 'command.presentation.material'),
  ).state;
}

describe('persisted presentation scenes', () => {
  it('stops at receipt-only and resumes the same scene after JSON roundtrip', () => {
    const receipt = applyAccepted(
      preparationState(),
      choose(FIRST_SLICE_ACTION_IDS.leaveWithServant, 'command.presentation.receipt'),
    );
    const reloaded = parseGameState(JSON.parse(JSON.stringify(receipt.state)));

    expect(reloaded.sceneId).toBe(FIRST_SLICE_SCENE_IDS.receiptOnly);
    const report = applyAccepted(
      reloaded,
      choose(FIRST_SLICE_ACTION_IDS.continueFromReceipt, 'command.presentation.receipt.continue'),
    );
    expect(report.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.returnReport);
  });

  it('persists the act boundary checkpoint before entering the third visit', () => {
    const encounter = applyAccepted(
      preparationState(),
      choose(FIRST_SLICE_ACTION_IDS.leaveWithServant, 'command.presentation.checkpoint.leave'),
    );
    const report = applyAccepted(
      encounter.state,
      choose(FIRST_SLICE_ACTION_IDS.continueFromReceipt, 'command.presentation.checkpoint.receipt'),
    );
    const checkpoint = applyAccepted(
      report.state,
      choose(FIRST_SLICE_ACTION_IDS.reportReceiptOnly, 'command.presentation.checkpoint.report'),
    );

    expect(checkpoint.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.sliceCheckpoint);
    expect(checkpoint.state.actId).toBe('act.longzhong.second-visit');
    const courtyard = applyAccepted(
      checkpoint.state,
      choose(
        FIRST_SLICE_ACTION_IDS.continueFromCheckpoint,
        'command.presentation.checkpoint.continue',
      ),
    );
    expect(courtyard.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.courtyardWait);
    expect(courtyard.state.actId).toBe('act.longzhong.third-visit');
  });

  it('persists identity reveal before reward actions become available', () => {
    const reveal = applyAccepted(
      buildAct4EntryFixture('f3-candidate'),
      courtyardAction(
        'command.presentation.identity',
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );

    expect(reveal.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.identityReveal);
    expect(
      decideFirstSliceAction(
        reveal.state,
        choose(FIRST_SLICE_ACTION_IDS.acceptSealedScroll, 'command.presentation.accept-too-early'),
      ).accepted,
    ).toBe(false);

    const reward = applyAccepted(
      reveal.state,
      choose(
        FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal,
        'command.presentation.identity.continue',
      ),
    );
    expect(reward.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.sliceReward);
  });

  it('rejects every continue action outside its owning presentation scene', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    const actions = [
      FIRST_SLICE_ACTION_IDS.continueFromReceipt,
      FIRST_SLICE_ACTION_IDS.continueFromCheckpoint,
      FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal,
    ];

    actions.forEach((actionId, index) => {
      const decision = decideFirstSliceAction(
        initial,
        choose(actionId, `command.presentation.invalid.${index}`),
      );
      expect(decision.accepted).toBe(false);
      expect(decision.state).toBe(initial);
    });
  });
});
