import { describe, expect, it } from 'vitest';

import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import { projectFirstSliceView } from '../../packages/game-runtime/src/index';
import { reachDepartureEcho, reachGateDuty } from './first-slice-runtime-fixtures';

const departureRoutes = [
  {
    name: 'aligned order and quiet duty',
    intentActionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
    intentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
    dutyActionId: FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
    lineId: 'line.act4.departure.zhang-fei.reliable',
  },
  {
    name: 'unaligned but disciplined duty',
    intentActionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
    intentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
    dutyActionId: FIRST_SLICE_ACTION_IDS.holdPosition,
    lineId: 'line.act4.departure.zhang-fei.steady',
  },
  {
    name: 'impatience repaired by action',
    intentActionId: FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    intentId: FIRST_SLICE_INTENT_IDS.echoImpatience,
    dutyActionId: FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
    lineId: 'line.act4.departure.zhang-fei.repairing',
  },
] as const;

describe('third-visit presentation projection', () => {
  it.each(departureRoutes)('selects the deterministic departure echo for $name', (route) => {
    const state = reachDepartureEcho(
      `command.runtime.projection.${route.name.replaceAll(' ', '-')}`,
      route.intentActionId,
      route.intentId,
      route.dutyActionId,
    );

    const view = projectFirstSliceView(state);

    expect(view.lines.map((line) => line.lineId)).toContain(route.lineId);
    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
    expect(view.interaction).toBe('complete');
    expect(view.completion).toBe('third_visit_complete');
    expect(view.options).toEqual([]);
  });

  it('does not complete an earlier scene even if a malformed save claims agreement', () => {
    const state = reachGateDuty('command.runtime.projection.early');
    const forgedAgreement = parseGameState({
      ...state,
      confirmedFacts: {
        ...state.confirmedFacts,
        [FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]: true,
      },
    });

    const view = projectFirstSliceView(forgedAgreement);

    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
    expect(view.interaction).toBe('awaiting_choice');
    expect(view.completion).toBeNull();
    expect(view.options).toHaveLength(3);
  });

  it('rejects a terminal scene that lacks the deterministic agreement fact', () => {
    const state = reachDepartureEcho('command.runtime.projection.missing-agreement');
    const withoutAgreement = parseGameState({
      ...state,
      confirmedFacts: {
        ...state.confirmedFacts,
        [FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]: false,
      },
    });

    expect(() => projectFirstSliceView(withoutAgreement)).toThrow(
      FIRST_SLICE_FACT_IDS.kongmingAgreedToServe,
    );
  });
});
