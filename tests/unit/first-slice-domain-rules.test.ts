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
  buildGateWatchState,
  choose,
  confirmIntent,
} from './first-slice-domain-fixtures';

function zhangfeiEvaluation(state: GameState): string | null {
  return (
    state.characterStates
      .find((character) => character.characterId === 'zhang-fei')
      ?.evaluations.find((evaluation) => evaluation.evaluationId === FIRST_SLICE_EVALUATION_ID)
      ?.levelId ?? null
  );
}

describe('third-visit fixed history chain', () => {
  it('assigns the player to the gate without replacing Guan Yu in the fire-threat vignette', () => {
    const state = buildGateWatchState();

    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateWatch);
    expect(state.confirmedFacts).toMatchObject({
      [FIRST_SLICE_FACT_IDS.thirdVisitStarted]: true,
      [FIRST_SLICE_FACT_IDS.playerAtGate]: true,
      [FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]: true,
      [FIRST_SLICE_FACT_IDS.noFire]: true,
    });
    expect(state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.thirdVisitGateWatch);
    const playerFacts = state.knowledge
      .filter((record) => record.knower.kind === 'player')
      .map((record) => record.factId);
    expect(playerFacts).toEqual([
      FIRST_SLICE_FACT_IDS.thirdVisitStarted,
      FIRST_SLICE_FACT_IDS.playerAtGate,
    ]);
  });

  it('keeps the fixed history facts invariant across all four confirmed intents', () => {
    Object.values(INTENT_FIXTURES).forEach((fixture) => {
      const state = applyAccepted(
        buildGateWatchState(),
        confirmIntent(fixture, `command.rules.intent.${fixture.intentId}`),
      ).state;

      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]).toBe(true);
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.noFire]).toBe(true);
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent]).toBe(
        fixture.intentId,
      );
    });
  });
});

describe('Zhang Fei intent and gate-duty evaluation', () => {
  it.each([
    [INTENT_FIXTURES.order, FIRST_SLICE_ACTION_IDS.keepFollowersQuiet],
    [INTENT_FIXTURES.guard, FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter],
    [INTENT_FIXTURES.reserve, FIRST_SLICE_ACTION_IDS.holdPosition],
  ])('marks aligned intent and action as reliable', (fixture, dutyActionId) => {
    const decision = applyAccepted(
      buildGateDutyState(fixture),
      choose(dutyActionId, `command.rules.aligned.${dutyActionId}`),
    );

    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]).toBe(
      FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable,
    );
    expect(zhangfeiEvaluation(decision.state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable);
    expect(decision.state.playerState.dutyIds).toContain(
      FIRST_SLICE_DUTY_IDS.returnEscortRearWatch,
    );
  });

  it('keeps a non-aligned but disciplined combination steady', () => {
    const decision = applyAccepted(
      buildGateDutyState(INTENT_FIXTURES.order),
      choose(FIRST_SLICE_ACTION_IDS.holdPosition, 'command.rules.steady'),
    );

    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction]).toBe(
      FIRST_SLICE_GATE_DUTIES.holdPosition,
    );
    expect(zhangfeiEvaluation(decision.state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.steady);
    expect(decision.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.returnEscortRearWatch,
    );
  });

  it('caps impatient agreement at repairing even when the later action is disciplined', () => {
    const decision = applyAccepted(
      buildGateDutyState(INTENT_FIXTURES.echo),
      choose(FIRST_SLICE_ACTION_IDS.keepFollowersQuiet, 'command.rules.repairing'),
    );

    expect(zhangfeiEvaluation(decision.state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.repairing);
    expect(decision.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.returnEscortRearWatch,
    );
  });
});
