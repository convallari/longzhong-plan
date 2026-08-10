import { describe, expect, it } from 'vitest';

import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import {
  eligibleFirstSlicePhases,
  projectFirstSliceInteractionOptions,
  projectFirstSliceView,
} from '../../packages/game-runtime/src/index';
import {
  reachDepartureEcho,
  reachGateDuty,
  reachIncident,
  reachPrivateCounsel,
  reachZhangfeiQuestion,
} from './first-slice-runtime-fixtures';

describe('third-visit interaction presentation', () => {
  it('makes Zhang Fei response required while preserving silence, questions and free text', () => {
    const state = reachZhangfeiQuestion('command.integrity.question');
    const view = projectFirstSliceView(state);
    const options = projectFirstSliceInteractionOptions(state, eligibleFirstSlicePhases(state)[0]!);

    expect(view.lines.map((line) => line.lineId)).toEqual(['line.act4.question.zhang-fei.001']);
    expect(view.interaction).toMatchObject({
      modes: ['ask', 'speak', 'continue'],
      participation: 'required',
      freeText: { maxLength: 280 },
      respondingCharacterName: '张飞',
    });
    expect(view.options).toEqual([]);
    expect(options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.confirmOrder,
      FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
      FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
      FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
      FIRST_SLICE_ACTION_IDS.confirmSilence,
      FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
      FIRST_SLICE_ACTION_IDS.confirmAskWorthWaiting,
      FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse,
    ]);
  });

  it('shows only the incident choices belonging to the selected duty', () => {
    const state = reachIncident('command.integrity.incident');
    const view = projectFirstSliceView(state);
    const options = projectFirstSliceInteractionOptions(state, eligibleFirstSlicePhases(state)[0]!);
    expect(view.options).toEqual([]);
    expect(options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.quietCalmByHand,
      FIRST_SLICE_ACTION_IDS.quietSplitFollowers,
      FIRST_SLICE_ACTION_IDS.freeIncidentAction,
    ]);
    expect(view.page.objective?.summary).toContain('两种处理都合理');
  });
});

describe('third-visit player-safe context', () => {
  it('stores a future-origin claim as doubt and an open matter, never as future knowledge', () => {
    const state = reachGateDuty(
      'command.integrity.future',
      FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
      FIRST_SLICE_INTENT_IDS.claimFutureOrigin,
    );
    const view = projectFirstSliceView(state);
    const zhangKnowledge = state.knowledge
      .filter(
        (record) => record.knower.kind === 'character' && record.knower.characterId === 'zhang-fei',
      )
      .map((record) => record.factId);

    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin]).toBe(true);
    expect(view.openMatters).toEqual([expect.objectContaining({ label: '一个尚未被相信的说法' })]);
    expect(zhangKnowledge).toContain(FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin);
    expect(zhangKnowledge).not.toContain(FIRST_SLICE_FACT_IDS.kongmingAgreedToServe);
    expect(JSON.stringify(view)).not.toContain(FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin);
  });

  it('keeps private counsel outside player knowledge while presenting two readable spreads', () => {
    const state = reachPrivateCounsel('command.integrity.counsel');
    const view = projectFirstSliceView(state);
    expect(view.pagination.count).toBe(2);
    expect(view.pagination).toMatchObject({ leftFolio: 8, rightFolio: 9 });
    expect(view.pagination.canNext).toBe(true);
    expect(
      state.knowledge.some(
        (record) =>
          record.knower.kind === 'player' &&
          record.factId === FIRST_SLICE_FACT_IDS.privateCounselCompleted,
      ),
    ).toBe(false);
    expect(view.interaction.respondingCharacterName).toBeNull();
    expect(view.options).toEqual([]);
  });

  it('numbers the two leaves as one physical spread and advances folios only on a real page turn', () => {
    const cottage = projectFirstSliceView(reachZhangfeiQuestion('command.integrity.folio-cottage'));
    const counselState = reachPrivateCounsel('command.integrity.folio-counsel');
    const counsel = projectFirstSliceView(counselState);
    const nextCounsel = projectFirstSliceView(
      counselState,
      eligibleFirstSlicePhases(counselState)[1]!.spreadId,
    );

    expect(cottage.pagination).toMatchObject({ leftFolio: 4, rightFolio: 5 });
    expect(counsel.pagination).toMatchObject({ leftFolio: 8, rightFolio: 9 });
    expect(nextCounsel.pagination).toMatchObject({ leftFolio: 10, rightFolio: 11 });
  });

  it('projects safe duties, history and character memory without internal identifiers', () => {
    const state = reachDepartureEcho('command.integrity.safe-view');
    const view = projectFirstSliceView(state);
    expect(state.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.returnEscortRearOrder);
    expect(view.activeDuties.map((duty) => duty.label)).toContain('回程后队秩序');
    expect(view.historyEntries.map((entry) => entry.title)).toEqual([
      '第三顾启程',
      '关羽劝住张飞',
      '孔明自然醒来',
      '孔明出山',
    ]);
    expect(view.page.character?.rememberedItems).toContain('你的明确回应');
    expect(JSON.stringify(view)).not.toMatch(/fact\.|duty\.|variant\.|phaseId|knowledgeBoundary/);
  });
});

describe('third-visit deterministic completion', () => {
  it('keeps impatience and later repair as distinct parts of Zhang Fei evaluation', () => {
    const state = reachDepartureEcho(
      'command.integrity.repairing',
      FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
      FIRST_SLICE_INTENT_IDS.echoImpatience,
    );
    const view = projectFirstSliceView(state);
    expect(view.lines.map((line) => line.lineId)).toContain(
      'line.act4.departure.zhang-fei.repairing',
    );
    expect(view.lines.map((line) => line.lineId)).not.toContain(
      'line.act4.departure.zhang-fei.reliable',
    );
  });

  it('requires the evaluation used by the final presentation selector', () => {
    const state = reachDepartureEcho('command.integrity.missing-evaluation');
    const withoutEvaluation = parseGameState({
      ...state,
      confirmedFacts: Object.fromEntries(
        Object.entries(state.confirmedFacts).filter(
          ([factId]) => factId !== FIRST_SLICE_FACT_IDS.zhangfeiEvaluation,
        ),
      ),
    });
    expect(() => projectFirstSliceView(withoutEvaluation)).toThrow(/confirmed value/);
  });

  it('survives JSON reload with one stable completion and no extra action', () => {
    const state = reachDepartureEcho('command.integrity.complete');
    const view = projectFirstSliceView(state);
    const restored = projectFirstSliceView(parseGameState(JSON.parse(JSON.stringify(state))));
    expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
    expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]).toBe(true);
    expect(view.completion).toBe('third_visit_complete');
    expect(view.options).toEqual([]);
    expect(restored).toEqual(view);
  });
});
