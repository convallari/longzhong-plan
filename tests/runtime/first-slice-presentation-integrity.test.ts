import { describe, expect, it } from 'vitest';

import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import { projectFirstSliceView } from '../../packages/game-runtime/src/index';
import {
  reachDepartureEcho,
  reachGateDuty,
  reachGateWatch,
  reachKongmingAwakens,
  reachPrivateCounsel,
} from './first-slice-runtime-fixtures';

describe('third-visit ordered presentation', () => {
  it('keeps the gate-watch boundary and confirmation choices explicit', () => {
    const view = projectFirstSliceView(reachGateWatch('command.integrity.gate-watch'));

    expect(view.lines.map((line) => line.lineId)).toEqual([
      'line.act4.gate.narration.001',
      'line.act4.gate.system.001',
      'line.act4.gate.narration.002',
      'line.act4.gate.narration.003',
      'line.act4.gate.zhang-fei.001',
      'line.act4.gate.system.002',
    ]);
    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.confirmOrder,
      FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
      FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
      FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    ]);
    expect(view.options.every((option) => option.kind === 'intent')).toBe(true);
    expect(view.freeText).toEqual({
      maxLength: 280,
      offlineBehavior: 'keep_draft_and_use_fixed_intent',
    });
  });

  it('orders the fixed 隆中对 presentation without granting the player private knowledge', () => {
    const state = reachPrivateCounsel('command.integrity.private-counsel');
    const view = projectFirstSliceView(state);

    expect(view.lines.map((line) => line.lineId)).toEqual([
      'line.act4.counsel.system.001',
      'line.act4.counsel.narration.001',
      'line.act4.counsel.zhuge.001',
      'line.act4.counsel.zhuge.002',
      'line.act4.counsel.narration.002',
      'line.act4.counsel.zhuge.003',
      'line.act4.counsel.narration.003',
    ]);
    expect(
      state.knowledge.some(
        (record) =>
          record.knower.kind === 'player' &&
          record.factId === FIRST_SLICE_FACT_IDS.privateCounselCompleted,
      ),
    ).toBe(false);
    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.continueToDeparture,
    ]);
  });
});

describe('third-visit player-safe projection', () => {
  it('recaps only confirmed player-known intent and performed duty', () => {
    const beforeDuty = projectFirstSliceView(reachGateDuty('command.integrity.recap-before-duty'));
    const afterDuty = projectFirstSliceView(
      reachKongmingAwakens('command.integrity.recap-after-duty'),
    );

    expect(beforeDuty.recapLines.map((line) => line.lineId)).toEqual([
      'line.act4.context.leading',
      'line.act4.context.intent-order',
      'line.act4.context.duty-pending',
      'line.act4.context.trailing',
    ]);
    expect(afterDuty.recapLines.map((line) => line.lineId)).toEqual([
      'line.act4.context.leading',
      'line.act4.context.intent-order',
      'line.act4.context.duty-quiet',
      'line.act4.context.trailing',
    ]);
  });

  it('falls back to unknown rather than revealing a confirmed fact missing player knowledge', () => {
    const state = reachGateDuty('command.integrity.knowledge-boundary');
    const withoutIntentKnowledge = parseGameState({
      ...state,
      knowledge: state.knowledge.filter(
        (record) =>
          record.knower.kind !== 'player' ||
          record.factId !== FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
      ),
    });

    const lineIds = projectFirstSliceView(withoutIntentKnowledge).recapLines.map(
      (line) => line.lineId,
    );

    expect(lineIds).toContain('line.act4.context.intent-unknown');
    expect(lineIds).not.toContain('line.act4.context.intent-order');
  });

  it('projects stable labels but never raw facts, duties, variants, or state', () => {
    const state = reachKongmingAwakens('command.integrity.safe-view');
    const view = projectFirstSliceView(state);

    expect(state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearWatch);
    expect(view.activeDuties).toEqual([
      {
        label: '随行护卫',
        summary: '随侍刘备，护卫、传令并在职责范围内观察和行动。',
      },
      {
        label: '回程后队',
        summary: '随张飞看住回程后队，避免随从踩田扰民；尚未履行。',
      },
    ]);
    expect(view).not.toHaveProperty('state');
    expect(JSON.stringify(view)).not.toMatch(/fact\.act4|duty\.return|variant\.act4/);
  });
});

describe('third-visit deterministic completion', () => {
  it('selects the repair echo without erasing the earlier impatience', () => {
    const state = reachDepartureEcho(
      'command.integrity.repairing',
      FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
      FIRST_SLICE_INTENT_IDS.echoImpatience,
      FIRST_SLICE_ACTION_IDS.holdPosition,
    );
    const view = projectFirstSliceView(state);

    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent]).toBe(
      FIRST_SLICE_INTENT_IDS.echoImpatience,
    );
    expect(view.lines.map((line) => line.lineId)).toContain(
      'line.act4.departure.zhang-fei.repairing',
    );
    expect(view.lines.map((line) => line.lineId)).not.toContain(
      'line.act4.departure.zhang-fei.reliable',
    );
  });

  it('requires the departure evaluation used by the deterministic variant selector', () => {
    const state = reachDepartureEcho('command.integrity.missing-evaluation');
    const withoutEvaluation = parseGameState({
      ...state,
      confirmedFacts: Object.fromEntries(
        Object.entries(state.confirmedFacts).filter(
          ([factId]) => factId !== FIRST_SLICE_FACT_IDS.zhangfeiEvaluation,
        ),
      ),
    });

    expect(() => projectFirstSliceView(withoutEvaluation)).toThrow(
      FIRST_SLICE_FACT_IDS.zhangfeiEvaluation,
    );
  });

  it('survives JSON reload with one stable completion and no extra action', () => {
    const state = reachDepartureEcho('command.integrity.complete');
    const view = projectFirstSliceView(state);
    const restored = projectFirstSliceView(parseGameState(JSON.parse(JSON.stringify(state))));

    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]).toBe(true);
    expect(view.interaction).toBe('complete');
    expect(view.completion).toBe('third_visit_complete');
    expect(view.options).toEqual([]);
    expect(restored).toEqual(view);
  });
});
