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
import { parseGameAction } from '../../packages/contracts/src/index';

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

describe('free response and natural-language duty incidents', () => {
  it('accepts unmatched free speech as an effective remembered turn instead of rejecting it', () => {
    const playerText = '这山风让我想起很久以后的事，不过我也说不清。';
    const decision = applyAccepted(
      buildQuestionState('command.rules.free'),
      parseGameAction({
        type: 'submit_free_text',
        clientActionId: 'command.rules.free.response',
        actionId: FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse,
        playerText,
      }),
    );

    expect(decision.state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.playerZhangfeiText]).toBe(playerText);
    expect(
      decision.state.memories.some(
        (memory) =>
          memory.characterId === 'zhang-fei' &&
          memory.semanticId === 'memory-semantic.zhangfei-heard-player-free-expression',
      ),
    ).toBe(true);
  });

  it('lets natural-language duty and incident actions drive the local blank-space plot', () => {
    const response = applyAccepted(
      buildQuestionState('command.rules.free-chain'),
      parseGameAction({
        type: 'submit_free_text',
        clientActionId: 'command.rules.free-chain.response',
        actionId: FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse,
        playerText: '先看眼前，我去外侧照看。',
      }),
    ).state;
    const duty = applyAccepted(
      response,
      parseGameAction({
        type: 'submit_free_text',
        clientActionId: 'command.rules.free-chain.duty',
        actionId: FIRST_SLICE_ACTION_IDS.freeDutyAction,
        playerText: '我沿马队走一圈，也提醒后排别高声说话。',
      }),
    ).state;
    const resolved = applyAccepted(
      duty,
      parseGameAction({
        type: 'submit_free_text',
        clientActionId: 'command.rules.free-chain.resolve',
        actionId: FIRST_SLICE_ACTION_IDS.freeIncidentAction,
        playerText: '我先牵住最躁的马，再让两个人把路沿清开。',
      }),
    ).state;

    expect(duty.confirmedFacts[FIRST_SLICE_FACT_IDS.playerDutyText]).toContain('马队');
    expect(resolved.confirmedFacts[FIRST_SLICE_FACT_IDS.playerIncidentText]).toContain('牵住');
    expect(resolved.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyCompleted]).toBe(true);
    expect(resolved.sceneId).toBe(FIRST_SLICE_SCENE_IDS.kongmingAwakens);
  });
});

describe('future claim and authored duty variants', () => {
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
