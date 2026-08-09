import { describe, expect, it } from 'vitest';

import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import {
  INTENT_FIXTURES,
  applyAccepted,
  buildGateDutyState,
  choose,
  completeFirstSlice,
} from './first-slice-domain-fixtures';

describe('third-visit completion', () => {
  it('completes the fixed historical chain while the player remains outside the private counsel', () => {
    const state = completeFirstSlice();

    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
    expect(state.confirmedFacts).toMatchObject({
      [FIRST_SLICE_FACT_IDS.noFire]: true,
      [FIRST_SLICE_FACT_IDS.kongmingAwokeNaturally]: true,
      [FIRST_SLICE_FACT_IDS.playerRemainedOutsideCounsel]: true,
      [FIRST_SLICE_FACT_IDS.privateCounselCompleted]: true,
      [FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]: true,
      [FIRST_SLICE_FACT_IDS.zhangfeiMemoryEchoed]: true,
    });
    expect(state.knowledge.some((record) => record.factId.includes('counsel-content'))).toBe(false);
  });

  it('retains the earned return-escort duty only on the reliable route', () => {
    const reliable = completeFirstSlice(
      INTENT_FIXTURES.guard,
      FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
    );
    const steady = completeFirstSlice(INTENT_FIXTURES.guard, FIRST_SLICE_ACTION_IDS.holdPosition);

    expect(reliable.confirmedFacts[FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]).toBe(
      FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable,
    );
    expect(reliable.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearWatch);
    expect(steady.confirmedFacts[FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]).toBe(
      FIRST_SLICE_EVALUATION_LEVEL_IDS.steady,
    );
    expect(steady.playerState.dutyIds).not.toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearWatch);
  });

  it('records three ordered Zhang Fei memories across intent, action, and departure echo', () => {
    const state = completeFirstSlice(INTENT_FIXTURES.reserve, FIRST_SLICE_ACTION_IDS.holdPosition);
    const memories = state.memories.filter((memory) => memory.characterId === 'zhang-fei');

    expect(memories).toHaveLength(3);
    expect(memories.map((memory) => memory.sequence)).toEqual([2, 3, 5]);
    expect(memories[1]?.relation).toEqual({
      kind: 'supplements',
      targetMemoryId: memories[0]?.memoryId,
    });
    expect(memories[2]?.relation).toEqual({
      kind: 'supplements',
      targetMemoryId: memories[1]?.memoryId,
    });
  });

  it('removes the temporary gate-watch duty once a concrete action is taken', () => {
    const decision = applyAccepted(
      buildGateDutyState(),
      choose(FIRST_SLICE_ACTION_IDS.keepFollowersQuiet, 'command.completion.gate-duty'),
    );

    expect(decision.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.thirdVisitGateWatch,
    );
  });
});
