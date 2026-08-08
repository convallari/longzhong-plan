import { describe, expect, it } from 'vitest';

import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_FACT_IDS,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from './first-slice-domain-fixtures';

function trustedRewardState() {
  const reveal = applyAccepted(
    buildAct4EntryFixture('f3-candidate'),
    courtyardAction('command.completion.courtyard.1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
  );
  return applyAccepted(
    reveal.state,
    action(
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal },
      'command.completion.reveal.1',
    ),
  ).state;
}

describe('sealed-scroll duty lifecycle', () => {
  it('starts duty only after accept, then requires repeat and actual handover', () => {
    const reward = trustedRewardState();
    expect(reward.playerState.dutyIds).not.toContain(FIRST_SLICE_DUTY_IDS.sealedScrollCourier);

    const accepted = applyAccepted(
      reward,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptSealedScroll },
        'command.completion.accept.1',
      ),
    );
    expect(accepted.state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.sealedScrollCourier);
    expect(
      accepted.state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollDelivered],
    ).toBeUndefined();

    const repeated = applyAccepted(
      accepted.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction },
        'command.completion.repeat.1',
      ),
    );
    expect(repeated.state.sceneId).toBe('scene.act4.newye-handover');
    expect(repeated.state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.sealedScrollCourier);

    const delivered = applyAccepted(
      repeated.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.deliverSealedScroll },
        'command.completion.deliver.1',
      ),
    );
    expect(delivered.state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollDelivered]).toBe(true);
    expect(delivered.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.sealedScrollCourier,
    );
  });
});

describe('sealed-scroll duty guards', () => {
  it('rejects accept-scroll outside the trusted reward route', () => {
    const f2Reveal = applyAccepted(
      buildAct4EntryFixture('f2'),
      courtyardAction('command.completion.f2.1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );
    const f2 = applyAccepted(
      f2Reveal.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal },
        'command.completion.f2.reveal.1',
      ),
    );
    const rejected = decideFirstSliceAction(
      f2.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptSealedScroll },
        'command.completion.f2.accept.1',
      ),
    );

    expect(rejected.accepted).toBe(false);
    expect(rejected.state).toBe(f2.state);
  });

  it('does not let a new command deliver the same scroll twice', () => {
    const accepted = applyAccepted(
      trustedRewardState(),
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptSealedScroll },
        'command.completion.once.accept',
      ),
    );
    const repeated = applyAccepted(
      accepted.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction },
        'command.completion.once.repeat',
      ),
    );
    const delivered = applyAccepted(
      repeated.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.deliverSealedScroll },
        'command.completion.once.deliver',
      ),
    );
    const replay = decideFirstSliceAction(
      delivered.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.deliverSealedScroll },
        'command.completion.twice.deliver',
      ),
    );

    expect(replay.accepted).toBe(false);
    expect(replay.events).toEqual([]);
    expect(replay.state).toBe(delivered.state);
  });
});
