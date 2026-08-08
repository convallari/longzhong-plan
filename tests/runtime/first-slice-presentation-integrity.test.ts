import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameState, type GameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_FACT_IDS,
  createFirstSliceInitialState,
} from '../../packages/game-domain/src/index';
import { projectFirstSliceView } from '../../packages/game-runtime/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from '../unit/first-slice-domain-fixtures';

function choose(state: GameState, actionId: string, commandId: string): GameState {
  return applyAccepted(state, action({ type: 'choose', actionId }, commandId)).state;
}

function reachEncounter(materialActionId: string): GameState {
  let state = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  state = choose(state, FIRST_SLICE_ACTION_IDS.acceptDelivery, 'command.integrity.accept');
  state = choose(state, materialActionId, 'command.integrity.material');
  return choose(state, FIRST_SLICE_ACTION_IDS.verifyReceipt, 'command.integrity.verify');
}

function reachNoEncounterReport(): GameState {
  let state = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  state = choose(state, FIRST_SLICE_ACTION_IDS.acceptDelivery, 'command.integrity.f0.accept');
  state = choose(
    state,
    FIRST_SLICE_ACTION_IDS.selectSincereIntent,
    'command.integrity.f0.material',
  );
  state = choose(state, FIRST_SLICE_ACTION_IDS.leaveWithServant, 'command.integrity.f0.leave');
  return choose(state, FIRST_SLICE_ACTION_IDS.continueFromReceipt, 'command.integrity.f0.continue');
}

function reachReward(fixtureId: Parameters<typeof buildAct4EntryFixture>[0]): GameState {
  const entry = buildAct4EntryFixture(fixtureId);
  const reveal = choose(
    entry,
    FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
    `command.integrity.courtyard.${fixtureId}`,
  );
  return choose(
    reveal,
    FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal,
    `command.integrity.reveal.${fixtureId}`,
  );
}

describe('first-slice route-specific options', () => {
  it('offers only the truthful receipt report when no encounter occurred', () => {
    const view = projectFirstSliceView(reachNoEncounterReport());

    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.reportReceiptOnly,
    ]);
  });
});

describe('first-slice ordered presentation', () => {
  it.each([
    [FIRST_SLICE_ACTION_IDS.selectSincereIntent, 'line.act3.encounter.stranger.material-intent'],
    [FIRST_SLICE_ACTION_IDS.selectRecentBattle, 'line.act3.encounter.stranger.material-battle'],
    [FIRST_SLICE_ACTION_IDS.selectLocalConditions, 'line.act3.encounter.stranger.material-local'],
  ] as const)(
    'orders the selected material question before the player prompt',
    (actionId, lineId) => {
      const view = projectFirstSliceView(reachEncounter(actionId));

      expect(view.lines.map((line) => line.lineId)).toEqual([
        'line.act3.encounter.narration.001',
        'line.act3.encounter.narration.002',
        'line.act3.encounter.stranger.001',
        lineId,
        'line.act3.encounter.player.prompt',
      ]);
    },
  );

  it('keeps the repair source statement before Zhuge Liang uses it', () => {
    const view = projectFirstSliceView(reachReward('repair'));

    expect(view.lines.map((line) => line.lineId)).toEqual([
      'line.act4.reward.liu-bei.repair',
      'line.act4.reward.zhuge.f2',
      'line.act4.reward.narration.f2',
    ]);
  });

  it('shows the sealed-scroll instruction only after the player accepts the scroll', () => {
    const reward = reachReward('f3-candidate');
    const initial = projectFirstSliceView(reward);
    const accepted = choose(
      reward,
      FIRST_SLICE_ACTION_IDS.acceptSealedScroll,
      'command.integrity.accept-scroll',
    );

    expect(initial.lines.map((line) => line.lineId)).not.toContain('line.act4.reward.zhuge.f3.002');
    expect(projectFirstSliceView(accepted).lines.map((line) => line.lineId)).toEqual([
      'line.act4.reward.zhuge.f3.002',
    ]);
    expect(initial.activeDuties).toEqual([
      { label: '随侍护卫', summary: '随刘备行止，守卫并执行明确交办。' },
    ]);
    expect(projectFirstSliceView(accepted).activeDuties).toEqual([
      { label: '随侍护卫', summary: '随刘备行止，守卫并执行明确交办。' },
      {
        label: '封缄手卷递送',
        summary: '将封缄手卷原样送至新野刘备案前，不拆封、不转交。',
      },
    ]);
  });

  it('marks the actual sealed-scroll handover as the highest-route completion', () => {
    let state = reachReward('f3-candidate');
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.acceptSealedScroll,
      'command.integrity.complete.accept',
    );
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction,
      'command.integrity.complete.repeat',
    );
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.deliverSealedScroll,
      'command.integrity.complete.deliver',
    );

    const view = projectFirstSliceView(state);
    expect(view.interaction).toBe('complete');
    expect(view.completion).toBe('sealed_scroll_complete');
    expect(view.options).toEqual([]);
    expect(view.activeDuties).toEqual([
      { label: '随侍护卫', summary: '随刘备行止，守卫并执行明确交办。' },
    ]);
  });
});

describe('first-slice safe presentation facts', () => {
  it('projects the temporary inflated-report recap before correction', () => {
    let state = reachEncounter(FIRST_SLICE_ACTION_IDS.selectLocalConditions);
    state = applyAccepted(
      state,
      action(
        {
          type: 'confirm_intent',
          actionId: FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
          intentId: 'intent.answer.grounded-observation',
        },
        'command.integrity.inflated.answer',
      ),
    ).state;
    state = applyAccepted(
      state,
      action(
        {
          type: 'confirm_intent',
          actionId: FIRST_SLICE_ACTION_IDS.followupProvideEvidence,
          intentId: 'intent.followup.provide-evidence',
        },
        'command.integrity.inflated.followup',
      ),
    ).state;
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.reportInflated,
      'command.integrity.inflated.report',
    );

    expect(projectFirstSliceView(state).recapLines.map((line) => line.lineId)).toContain(
      'line.act3.checkpoint.recap.report-inflated',
    );
  });
});

describe('first-slice safe checkpoint projection', () => {
  it('includes the material execution question on the no-encounter route', () => {
    const entry = buildAct4EntryFixture('f0');
    const reveal = applyAccepted(
      entry,
      courtyardAction('command.integrity.f0', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );

    expect(projectFirstSliceView(reveal.state).lines.map((line) => line.lineId)).toContain(
      'line.act4.reveal.zhuge.question-local',
    );
  });

  it('builds checkpoint recap from player-known procedure, encounter, and report facts', () => {
    let state = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
    state = choose(state, FIRST_SLICE_ACTION_IDS.acceptDelivery, 'command.integrity.recap.accept');
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.selectLocalConditions,
      'command.integrity.recap.material',
    );
    state = choose(state, FIRST_SLICE_ACTION_IDS.leaveWithServant, 'command.integrity.recap.leave');
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.continueFromReceipt,
      'command.integrity.recap.receipt',
    );
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.reportReceiptOnly,
      'command.integrity.recap.report',
    );

    const view = projectFirstSliceView(state);
    expect(view.lines.map((line) => line.lineId)).toEqual([
      'line.act3.checkpoint.narration.001',
      'line.act3.checkpoint.narration.002',
    ]);
    expect(view.recapLines.map((line) => line.lineId)).toEqual([
      'line.act3.checkpoint.recap.duty',
      'line.act3.checkpoint.recap.procedure-leave',
      'line.act3.checkpoint.recap.encounter-unseen',
      'line.act3.checkpoint.recap.report-receipt',
      'line.act3.checkpoint.recap.unknown',
    ]);

    const missingPlayerKnowledge = parseGameState({
      ...state,
      knowledge: state.knowledge.filter(
        (record) =>
          record.knower.kind !== 'player' || record.factId !== FIRST_SLICE_FACT_IDS.reportMode,
      ),
    });
    expect(() => projectFirstSliceView(missingPlayerKnowledge)).toThrow(/player_knowledge/);
  });

  it('keeps the no-encounter recap free of a fabricated mountain-guest encounter', () => {
    let state = buildAct4EntryFixture('f0');
    const beforeReveal = projectFirstSliceView(state)
      .recapLines.map((line) => line.text)
      .join('\n');
    state = choose(
      state,
      FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      'command.integrity.f0-recap.reveal',
    );
    const afterReveal = projectFirstSliceView(state)
      .recapLines.map((line) => line.text)
      .join('\n');

    expect(beforeReveal).not.toMatch(/山中客|孔明/);
    expect(afterReveal).not.toContain('山中客');
    expect(afterReveal).toContain('孔明');
  });
});

describe('first-slice safe post-reveal projection', () => {
  it('replaces identity unknowns after reveal and survives JSON reload', () => {
    const reward = reachReward('f2');
    const view = projectFirstSliceView(reward);
    const restored = projectFirstSliceView(parseGameState(JSON.parse(JSON.stringify(reward))));

    expect(view.recapLines.map((line) => line.lineId)).toEqual([
      'line.act3.checkpoint.recap.duty',
      'line.act3.checkpoint.recap.procedure-verify',
      'line.act3.checkpoint.recap.encounter-seen',
      'line.act3.checkpoint.recap.report-receipt',
      'line.act3.checkpoint.recap.identity-revealed',
      'line.act3.checkpoint.recap.material-recovery-after-reveal',
    ]);
    expect(view.recapLines.map((line) => line.lineId)).not.toContain(
      'line.act3.checkpoint.recap.unknown',
    );
    expect(restored.recapLines).toEqual(view.recapLines);
  });

  it('keeps internal candidate duties outside the player-safe view', () => {
    const reward = reachReward('f2');
    const view = projectFirstSliceView(reward);

    expect(reward.playerState.dutyIds).toContain(FIRST_SLICE_DUTY_IDS.futureQuestionCandidate);
    expect(JSON.stringify(view)).not.toContain(FIRST_SLICE_DUTY_IDS.futureQuestionCandidate);
    expect(view.activeDuties).toEqual([
      { label: '随侍护卫', summary: '随刘备行止，守卫并执行明确交办。' },
    ]);
  });

  it('rejects a reward state that lacks its required presentation fact', () => {
    const reward = reachReward('f2');
    const withoutRewardVariant = parseGameState({
      ...reward,
      confirmedFacts: Object.fromEntries(
        Object.entries(reward.confirmedFacts).filter(
          ([factId]) => factId !== FIRST_SLICE_FACT_IDS.rewardVariant,
        ),
      ),
    });

    expect(() => projectFirstSliceView(withoutRewardVariant)).toThrow(
      FIRST_SLICE_FACT_IDS.rewardVariant,
    );
  });
});

describe('first-slice completed-route recap', () => {
  it('keeps F3 material recovery accurate through reward, handover, and JSON reload', () => {
    const reward = reachReward('f3-candidate');
    let completed = choose(
      reward,
      FIRST_SLICE_ACTION_IDS.acceptSealedScroll,
      'command.integrity.recap-f3.accept',
    );
    completed = choose(
      completed,
      FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction,
      'command.integrity.recap-f3.repeat',
    );
    completed = choose(
      completed,
      FIRST_SLICE_ACTION_IDS.deliverSealedScroll,
      'command.integrity.recap-f3.deliver',
    );

    for (const state of [reward, completed]) {
      const view = projectFirstSliceView(state);
      const restored = projectFirstSliceView(parseGameState(JSON.parse(JSON.stringify(state))));
      const recapText = view.recapLines.map((line) => line.text).join('\n');

      expect(recapText).not.toMatch(/未决|仍待后续回收/);
      expect(view.recapLines.map((line) => line.lineId)).toContain(
        'line.act3.checkpoint.recap.material-recovery-after-reveal',
      );
      expect(restored.recapLines).toEqual(view.recapLines);
    }
  });
});
