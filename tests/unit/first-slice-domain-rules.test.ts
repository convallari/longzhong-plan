import { describe, expect, it } from 'vitest';

import type { GameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_REPORT_MODES,
  FIRST_SLICE_REWARD_TIERS,
  FIRST_SLICE_REWARD_VARIANTS,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from './first-slice-domain-fixtures';

function zhugeEvaluation(state: GameState): string | null {
  return (
    state.characterStates
      .find((character) => character.characterId === 'zhuge-liang')
      ?.evaluations.find(
        (evaluation) => evaluation.evaluationId === 'evaluation.zhuge.player-reliability',
      )?.levelId ?? null
  );
}

function zhugeKnowledgeSource(state: GameState, factId: string): string | null {
  return (
    state.knowledge.find(
      (record) =>
        record.knower.kind === 'character' &&
        record.knower.characterId === 'zhuge-liang' &&
        record.factId === factId,
    )?.source ?? null
  );
}

describe('first-slice act 4 entry fixtures', () => {
  it.each([
    ['f0', false, FIRST_SLICE_REPORT_MODES.receiptOnly, null],
    ['f1', true, FIRST_SLICE_REPORT_MODES.receiptOnly, FIRST_SLICE_EVALUATION_LEVEL_IDS.recognized],
    [
      'f2',
      true,
      FIRST_SLICE_REPORT_MODES.receiptOnly,
      FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain,
    ],
    [
      'f3-candidate',
      true,
      FIRST_SLICE_REPORT_MODES.accuratePrivate,
      FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain,
    ],
    [
      'repair',
      true,
      FIRST_SLICE_REPORT_MODES.inflatedCorrected,
      FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain,
    ],
  ] as const)(
    'builds %s without preloading courtyard or sealed-scroll results',
    (fixtureId, encountered, reportMode, evaluation) => {
      const state = buildAct4EntryFixture(fixtureId);

      expect(state.sceneId).toBe('scene.act4.courtyard-wait');
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.encountered]).toBe(encountered);
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.reportMode]).toBe(reportMode);
      expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.courtyardReliability]).toBeUndefined();
      expect(state.playerState.dutyIds).not.toContain(FIRST_SLICE_DUTY_IDS.sealedScrollCourier);
      expect(zhugeEvaluation(state)).toBe(evaluation);
    },
  );

  it('keeps F2 distinct from the accurate-report F3 candidate', () => {
    const f2 = buildAct4EntryFixture('f2');
    const f3 = buildAct4EntryFixture('f3-candidate');

    expect(f2.confirmedFacts[FIRST_SLICE_FACT_IDS.groundedEvidence]).toBe(true);
    expect(f2.confirmedFacts[FIRST_SLICE_FACT_IDS.discretionObserved]).toBe(false);
    expect(f3.confirmedFacts[FIRST_SLICE_FACT_IDS.discretionObserved]).toBe(true);
  });
});

describe('courtyard F2 and F3 reward tiers', () => {
  const courtyardActions = [
    FIRST_SLICE_ACTION_IDS.courtyardDirectDeescalation,
    FIRST_SLICE_ACTION_IDS.courtyardGuanyuSupport,
    FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
  ];

  it.each(courtyardActions)('keeps standard F2 at worth-asking-again after %s', (actionId) => {
    const entry = buildAct4EntryFixture('f2');
    const decision = applyAccepted(
      entry,
      courtyardAction(`command.courtyard.f2.${actionId}`, actionId),
    );

    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier]).toBe(
      FIRST_SLICE_REWARD_TIERS.worthAskingAgain,
    );
    expect(zhugeEvaluation(decision.state)).toBe(FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain);
    expect(decision.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.sealedScrollCourier,
    );
  });

  it.each(courtyardActions)('upgrades only the F3 candidate after %s', (actionId) => {
    const entry = buildAct4EntryFixture('f3-candidate');
    const decision = applyAccepted(
      entry,
      courtyardAction(`command.courtyard.f3.${actionId}`, actionId),
    );

    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier]).toBe(
      FIRST_SLICE_REWARD_TIERS.trustedForSmallTask,
    );
    expect(zhugeEvaluation(decision.state)).toBe(
      FIRST_SLICE_EVALUATION_LEVEL_IDS.trustedForSmallTask,
    );
    expect(decision.state.playerState.dutyIds).not.toContain(
      FIRST_SLICE_DUTY_IDS.sealedScrollCourier,
    );
  });
});

describe('courtyard sources, caps, and exclusivity', () => {
  it('records the actual teller source before Zhuge Liang learns an earlier fact', () => {
    const f0 = applyAccepted(
      buildAct4EntryFixture('f0'),
      courtyardAction('command.courtyard.f0.source', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );
    const f3 = applyAccepted(
      buildAct4EntryFixture('f3-candidate'),
      courtyardAction('command.courtyard.f3.source', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );

    expect(f0.events[0]?.payload).toEqual(
      expect.objectContaining({
        toldSource: {
          tellerCharacterId: 'cottage-boy',
          factIds: [
            FIRST_SLICE_FACT_IDS.deliveryWithoutDisturbance,
            FIRST_SLICE_FACT_IDS.selectedMaterial,
          ],
        },
      }),
    );
    expect(f3.events[0]?.payload).toEqual(
      expect.objectContaining({
        toldSource: {
          tellerCharacterId: 'liu-bei',
          factIds: [FIRST_SLICE_FACT_IDS.accuratePrivateReport],
        },
      }),
    );
  });

  it('caps active correction at F2 and keep-claim at F1', () => {
    const repair = applyAccepted(
      buildAct4EntryFixture('repair'),
      courtyardAction('command.courtyard.repair.1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );
    const keepClaim = applyAccepted(
      buildAct4EntryFixture('keep-claim'),
      courtyardAction(
        'command.courtyard.keep-claim.1',
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );

    expect(repair.state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier]).toBe(
      FIRST_SLICE_REWARD_TIERS.worthAskingAgain,
    );
    expect(keepClaim.state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier]).toBe(
      FIRST_SLICE_REWARD_TIERS.recognized,
    );
    expect(keepClaim.aiCue?.intent).toBe(
      `presentation.first-slice.${FIRST_SLICE_REWARD_VARIANTS.keepClaim}`,
    );
  });

  it('rejects a second mutually exclusive courtyard action with a new command id', () => {
    const first = applyAccepted(
      buildAct4EntryFixture('f3-candidate'),
      courtyardAction('command.courtyard.once.1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );
    const second = decideFirstSliceAction(
      first.state,
      courtyardAction(
        'command.courtyard.once.2',
        FIRST_SLICE_ACTION_IDS.courtyardDirectDeescalation,
      ),
    );

    expect(second.accepted).toBe(false);
    expect(second.state).toBe(first.state);
    expect(second.events).toEqual([]);
  });
});

describe('courtyard material knowledge closure', () => {
  it.each([
    ['f0', 'told'],
    ['f1', 'witnessed'],
    ['f2', 'witnessed'],
    ['f3-candidate', 'witnessed'],
    ['repair', 'witnessed'],
    ['keep-claim', 'witnessed'],
  ] as const)('records a closed material source for %s identity dialogue', (fixtureId, source) => {
    const decision = applyAccepted(
      buildAct4EntryFixture(fixtureId),
      courtyardAction(
        `command.courtyard.${fixtureId}.material-source`,
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );

    expect(zhugeKnowledgeSource(decision.state, FIRST_SLICE_FACT_IDS.selectedMaterial)).toBe(
      source,
    );
  });
});
