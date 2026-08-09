import type { DutyId, GameState } from '@longzhong/contracts';
import { parseGameState } from '@longzhong/contracts';

import { FIRST_SLICE_ACT_IDS, FIRST_SLICE_DUTY_IDS, FIRST_SLICE_SCENE_IDS } from './constants';

export function createFirstSliceInitialState(contentVersion: string): GameState {
  return parseGameState({
    schemaVersion: 2,
    contentVersion,
    chapterId: 'longzhong',
    actId: FIRST_SLICE_ACT_IDS.thirdVisit,
    sceneId: FIRST_SLICE_SCENE_IDS.memoryAwakening,
    confirmedFacts: {},
    consumedActionIds: [],
    processedCommandIds: [],
    playerState: {
      roleId: 'role.time-displaced-household-guard',
      dutyIds: [FIRST_SLICE_DUTY_IDS.routineRetinue],
    },
    knowledge: [],
    characterStates: [],
    memories: [],
    openMatters: [],
    sequence: 0,
  });
}

export function replacePlayerDuties(state: GameState, dutyIds: readonly DutyId[]): GameState {
  return {
    ...state,
    playerState: { ...state.playerState, dutyIds },
  };
}

export function addPlayerDuty(state: GameState, dutyId: DutyId): GameState {
  if (state.playerState.dutyIds.includes(dutyId)) return state;
  return replacePlayerDuties(state, [...state.playerState.dutyIds, dutyId]);
}

export function removePlayerDuty(state: GameState, dutyId: DutyId): GameState {
  return replacePlayerDuties(
    state,
    state.playerState.dutyIds.filter((existing) => existing !== dutyId),
  );
}
