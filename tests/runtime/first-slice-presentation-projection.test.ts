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
    responseActionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
    responseIntentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
    lineId: 'line.act4.departure.zhang-fei.reliable',
  },
  {
    name: 'explicit silence followed by steady action',
    responseActionId: FIRST_SLICE_ACTION_IDS.confirmSilence,
    responseIntentId: FIRST_SLICE_INTENT_IDS.remainSilent,
    lineId: 'line.act4.departure.zhang-fei.steady',
  },
  {
    name: 'impatience repaired by action',
    responseActionId: FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    responseIntentId: FIRST_SLICE_INTENT_IDS.echoImpatience,
    lineId: 'line.act4.departure.zhang-fei.repairing',
  },
  {
    name: 'future claim remains unproven',
    responseActionId: FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    responseIntentId: FIRST_SLICE_INTENT_IDS.claimFutureOrigin,
    lineId: 'line.act4.departure.zhang-fei.wary',
  },
] as const;

describe('third-visit presentation projection', () => {
  it.each(departureRoutes)('selects the deterministic departure echo for $name', (route) => {
    const state = reachDepartureEcho(
      `command.runtime.projection.${route.lineId.split('.').at(-1)}`,
      route.responseActionId,
      route.responseIntentId,
    );
    const view = projectFirstSliceView(state);

    expect(view.lines.map((line) => line.lineId)).toContain(route.lineId);
    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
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
    expect(view.interaction.participation).toBe('required');
    expect(view.completion).toBeNull();
    expect(view.interaction.freeText).toEqual(expect.objectContaining({ maxLength: 280 }));
    expect(view.options).toEqual([]);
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
    expect(() => projectFirstSliceView(withoutAgreement)).toThrow(/ending is incomplete/);
  });
});
