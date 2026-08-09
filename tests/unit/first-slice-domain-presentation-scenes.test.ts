import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_SCENE_IDS,
  createFirstSliceInitialState,
} from '../../packages/game-domain/src/index';
import {
  INTENT_FIXTURES,
  applyAccepted,
  buildGateDutyState,
  buildGateWatchState,
  choose,
  confirmIntent,
} from './first-slice-domain-fixtures';

describe('persisted third-visit presentation scenes', () => {
  it('persists the gate-watch AI interaction boundary across JSON roundtrip', () => {
    const reloaded = parseGameState(JSON.parse(JSON.stringify(buildGateWatchState())));

    expect(reloaded.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateWatch);
    const confirmed = applyAccepted(
      reloaded,
      confirmIntent(INTENT_FIXTURES.reserve, 'command.presentation.intent'),
    );
    expect(confirmed.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
  });

  it('persists each original-grounded transition as an explicit scene', () => {
    const duty = applyAccepted(
      buildGateDutyState(INTENT_FIXTURES.order),
      choose(FIRST_SLICE_ACTION_IDS.keepFollowersQuiet, 'command.presentation.duty'),
    );
    expect(duty.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.kongmingAwakens);

    const counsel = applyAccepted(
      parseGameState(JSON.parse(JSON.stringify(duty.state))),
      choose(FIRST_SLICE_ACTION_IDS.continueToAwakening, 'command.presentation.awakening'),
    );
    expect(counsel.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.privateCounsel);

    const departure = applyAccepted(
      parseGameState(JSON.parse(JSON.stringify(counsel.state))),
      choose(FIRST_SLICE_ACTION_IDS.continueToDeparture, 'command.presentation.departure'),
    );
    expect(departure.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
  });

  it('starts directly at the historically grounded Third Visit', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);

    expect(initial.actId).toBe('act.longzhong.third-visit');
    expect(initial.sceneId).toBe(FIRST_SLICE_SCENE_IDS.thirdVisitApproach);
    expect(initial.confirmedFacts).toEqual({});
  });
});
