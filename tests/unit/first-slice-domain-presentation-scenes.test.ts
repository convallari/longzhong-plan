import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_SCENE_IDS,
  createFirstSliceInitialState,
} from '../../packages/game-domain/src/index';
import {
  applyAccepted,
  buildGateDutyState,
  buildIncidentState,
  buildQuestionState,
  choose,
} from './first-slice-domain-fixtures';

describe('persisted third-visit scene boundaries', () => {
  it('restores the required Zhang Fei response window after JSON roundtrip', () => {
    const reloaded = parseGameState(JSON.parse(JSON.stringify(buildQuestionState())));
    expect(reloaded.sceneId).toBe(FIRST_SLICE_SCENE_IDS.zhangfeiQuestion);
  });

  it('persists duty selection, local incident, natural waking, counsel, and departure', () => {
    expect(buildGateDutyState().sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
    const incident = buildIncidentState();
    expect(incident.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateIncident);
    const waking = applyAccepted(
      incident,
      choose(FIRST_SLICE_ACTION_IDS.quietCalmByHand, 'command.presentation.incident'),
    ).state;
    expect(waking.sceneId).toBe(FIRST_SLICE_SCENE_IDS.kongmingAwakens);
    const counsel = applyAccepted(
      waking,
      choose(FIRST_SLICE_ACTION_IDS.continueToAwakening, 'command.presentation.awakening'),
    ).state;
    expect(counsel.sceneId).toBe(FIRST_SLICE_SCENE_IDS.privateCounsel);
    const departure = applyAccepted(
      counsel,
      choose(FIRST_SLICE_ACTION_IDS.continueToDeparture, 'command.presentation.departure'),
    ).state;
    expect(departure.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
  });

  it('starts at the time-displacement awakening rather than pretending the role is ordinary', () => {
    const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    expect(initial.sceneId).toBe(FIRST_SLICE_SCENE_IDS.memoryAwakening);
    expect(initial.playerState.roleId).toBe('role.time-displaced-household-guard');
  });
});
