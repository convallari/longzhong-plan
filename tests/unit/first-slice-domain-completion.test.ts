import { describe, expect, it } from 'vitest';

import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import {
  INTENT_FIXTURES,
  applyAccepted,
  buildIncidentState,
  choose,
  completeFirstSlice,
} from './first-slice-domain-fixtures';

describe('third-visit completion', () => {
  it('converges on no fire, natural waking, private counsel, and Kongming serving', () => {
    const state = completeFirstSlice();
    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
    expect(state.confirmedFacts).toMatchObject({
      [FIRST_SLICE_FACT_IDS.noFire]: true,
      [FIRST_SLICE_FACT_IDS.kongmingAwokeNaturally]: true,
      [FIRST_SLICE_FACT_IDS.playerRemainedOutsideCounsel]: true,
      [FIRST_SLICE_FACT_IDS.privateCounselCompleted]: true,
      [FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]: true,
    });
    expect(state.knowledge.some((record) => record.factId.includes('counsel-content'))).toBe(false);
  });

  it('carries forward a duty shaped by the player-selected local responsibility', () => {
    const quiet = completeFirstSlice();
    const perimeter = completeFirstSlice(
      INTENT_FIXTURES.guard,
      FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
      FIRST_SLICE_ACTION_IDS.perimeterCheckTrail,
    );
    const hold = completeFirstSlice(
      INTENT_FIXTURES.reserve,
      FIRST_SLICE_ACTION_IDS.holdPosition,
      FIRST_SLICE_ACTION_IDS.holdRepositionSilently,
    );
    expect(quiet.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearOrder);
    expect(perimeter.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortRouteWatch);
    expect(hold.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortClosePost);
  });

  it('keeps ordered Zhang Fei memories for restraint, response, observed work, and echo', () => {
    const memories = completeFirstSlice().memories.filter(
      (memory) => memory.characterId === 'zhang-fei',
    );
    expect(memories).toHaveLength(4);
    expect(memories.map((memory) => memory.semanticId)).toEqual([
      'memory-semantic.zhangfei-restrained-at-cottage',
      'memory-semantic.zhangfei-heard-player-response',
      'memory-semantic.zhangfei-observed-outer-duty',
      'memory-semantic.zhangfei-echoed-third-visit',
    ]);
    expect(memories.map((memory) => memory.sequence)).toEqual(
      [...memories.map((memory) => memory.sequence)].sort((a, b) => a - b),
    );
    expect(memories[2]?.relation?.targetMemoryId).toBe(memories[1]?.memoryId);
    expect(memories[3]?.relation?.targetMemoryId).toBe(memories[2]?.memoryId);
  });

  it('removes the temporary outer duty only after the incident is handled', () => {
    const before = buildIncidentState();
    expect(before.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.thirdVisitOuterDuty);
    const after = applyAccepted(
      before,
      choose(FIRST_SLICE_ACTION_IDS.quietSplitFollowers, 'command.completion.incident'),
    ).state;
    expect(after.playerState.dutyIds).not.toContain(FIRST_SLICE_DUTY_IDS.thirdVisitOuterDuty);
  });
});
