import { describe, expect, it } from 'vitest';

import type { GameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_ID,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_GATE_DUTIES,
  FIRST_SLICE_SCENE_IDS,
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

function evaluation(state: GameState): string | null {
  return (
    state.characterStates
      .find((character) => character.characterId === 'zhang-fei')
      ?.evaluations.find((item) => item.evaluationId === FIRST_SLICE_EVALUATION_ID)?.levelId ?? null
  );
}

describe('third-visit fixed history chain', () => {
  it('embeds the player as a time-displaced unnamed retainer without replacing Guan Yu', () => {
    const state = buildQuestionState();
    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.zhangfeiQuestion);
    expect(state.playerState.roleId).toBe('role.time-displaced-household-guard');
    expect(state.confirmedFacts).toMatchObject({
      [FIRST_SLICE_FACT_IDS.playerAwokeInHistory]: true,
      [FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]: true,
      [FIRST_SLICE_FACT_IDS.noFire]: true,
    });
    expect(state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.thirdVisitOuterDuty);
  });

  it('keeps Guan Yu restraint and no fire invariant across every response including silence', () => {
    Object.values(INTENT_FIXTURES).forEach((fixture) => {
      const state = applyAccepted(
        buildQuestionState(`command.rules.${fixture.intentId}`),
        confirmIntent(fixture, `command.rules.confirm.${fixture.intentId}`),
      ).state;
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]).toBe(true);
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.noFire]).toBe(true);
    });
  });
});

describe('free response, future claim, and duty incidents', () => {
  it('records a future-origin claim as Zhang Fei memory and an unresolved matter, not future knowledge', () => {
    const state = buildGateDutyState(INTENT_FIXTURES.future);
    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin]).toBe(true);
    expect(state.openMatters.map((matter) => matter.matterId)).toEqual([
      'matter.zhangfei.future-origin-claim',
    ]);
    expect(state.knowledge.some((record) => record.factId.includes('bowang'))).toBe(false);
    expect(evaluation(state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.wary);
  });

  it.each([
    [FIRST_SLICE_ACTION_IDS.keepFollowersQuiet, FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet],
    [
      FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
      FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter,
    ],
    [FIRST_SLICE_ACTION_IDS.holdPosition, FIRST_SLICE_GATE_DUTIES.holdPosition],
  ])('turns each chosen duty into a matching local incident', (actionId, duty) => {
    const state = applyAccepted(
      buildGateDutyState(),
      choose(actionId, `command.rules.${actionId}`),
    ).state;
    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateIncident);
    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction]).toBe(duty);
  });

  it.each([
    [FIRST_SLICE_ACTION_IDS.quietCalmByHand, FIRST_SLICE_ACTION_IDS.keepFollowersQuiet],
    [FIRST_SLICE_ACTION_IDS.quietSplitFollowers, FIRST_SLICE_ACTION_IDS.keepFollowersQuiet],
    [
      FIRST_SLICE_ACTION_IDS.perimeterLeadRestlessHorse,
      FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
    ],
    [FIRST_SLICE_ACTION_IDS.perimeterCheckTrail, FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter],
    [FIRST_SLICE_ACTION_IDS.holdStopCuriousServant, FIRST_SLICE_ACTION_IDS.holdPosition],
    [FIRST_SLICE_ACTION_IDS.holdRepositionSilently, FIRST_SLICE_ACTION_IDS.holdPosition],
  ])('accepts each of the six reasonable incident methods', (methodAction, dutyAction) => {
    const state = applyAccepted(
      buildIncidentState(INTENT_FIXTURES.order, dutyAction),
      choose(methodAction, `command.rules.method.${methodAction}`),
    ).state;
    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyCompleted]).toBe(true);
    expect(evaluation(state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable);
  });

  it('preserves an impatient response while allowing later action to repair rather than erase it', () => {
    const state = applyAccepted(
      buildIncidentState(INTENT_FIXTURES.echo),
      choose(FIRST_SLICE_ACTION_IDS.quietCalmByHand, 'command.rules.repair'),
    ).state;
    expect(evaluation(state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.repairing);
    expect(state.playerState.dutyIds).not.toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearOrder);
  });
});
