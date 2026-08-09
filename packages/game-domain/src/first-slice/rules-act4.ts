import type {
  EvaluationLevelId,
  GameAction,
  GameState,
  IntentId,
  SceneId,
} from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_COMMAND_TOPIC_ID,
  FIRST_SLICE_CONCERN_TOPIC_ID,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_GATE_DUTIES,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_RELIABILITY_TOPIC_ID,
  FIRST_SLICE_SCENE_IDS,
} from './constants';
import { appendCharacterMemory } from './memory';
import type { FirstSliceRule, FirstSliceRuleEntries } from './rule-types';
import { addPlayerDuty, removePlayerDuty } from './state';

function chooseInScene(
  state: GameState,
  action: GameAction,
  sceneId: SceneId,
): action is Extract<GameAction, { readonly type: 'choose' }> {
  return action.type === 'choose' && state.sceneId === sceneId;
}

function takeGateDutyRule(): FirstSliceRule {
  return (state, action) => {
    if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach)) return null;
    return {
      eventType: 'third-visit-gate-duty-assigned',
      payload: { actionId: action.actionId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.thirdVisitStarted]: true,
        [FIRST_SLICE_FACT_IDS.playerAtGate]: true,
        [FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]: true,
        [FIRST_SLICE_FACT_IDS.noFire]: true,
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.thirdVisitStarted, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.playerAtGate, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.gateWatch,
      transform: (nextState) => addPlayerDuty(nextState, FIRST_SLICE_DUTY_IDS.thirdVisitGateWatch),
    };
  };
}

function confirmIntentRule(intentId: IntentId): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'confirm_intent' ||
      action.intentId !== intentId ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.gateWatch ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent] !== undefined
    ) {
      return null;
    }
    const initialEvaluation =
      intentId === FIRST_SLICE_INTENT_IDS.echoImpatience
        ? FIRST_SLICE_EVALUATION_LEVEL_IDS.unproven
        : FIRST_SLICE_EVALUATION_LEVEL_IDS.steady;
    return {
      eventType: 'player-intent-confirmed',
      payload: { actionId: action.actionId, intentId },
      factChanges: { [FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent]: intentId },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.gateDuty,
      aiCue: {
        speakerId: stableId.character('zhang-fei'),
        intentId,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
          FIRST_SLICE_FACT_IDS.noFire,
          FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
        ],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: stableId.memorySemantic('memory-semantic.zhangfei-heard-player-intent'),
          topicIds: [FIRST_SLICE_CONCERN_TOPIC_ID, FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: [FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent],
          knowledgeSource: 'witnessed',
          evaluationLevelId: initialEvaluation,
          salience: 'high',
        }),
    };
  };
}

function finalEvaluation(state: GameState, duty: string): EvaluationLevelId {
  const intent = state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent];
  if (intent === FIRST_SLICE_INTENT_IDS.echoImpatience) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.repairing;
  }
  const aligned =
    (intent === FIRST_SLICE_INTENT_IDS.restateLordOrder &&
      duty === FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet) ||
    (intent === FIRST_SLICE_INTENT_IDS.redirectToGuardDuty &&
      duty === FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter) ||
    (intent === FIRST_SLICE_INTENT_IDS.reserveJudgment &&
      duty === FIRST_SLICE_GATE_DUTIES.holdPosition);
  return aligned
    ? FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable
    : FIRST_SLICE_EVALUATION_LEVEL_IDS.steady;
}

function gateDutyRule(duty: string): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.gateDuty) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent] === undefined
    ) {
      return null;
    }
    const evaluationLevelId = finalEvaluation(state, duty);
    return {
      eventType: 'gate-duty-completed',
      payload: { actionId: action.actionId, duty, evaluationLevelId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.gateDutyAction]: duty,
        [FIRST_SLICE_FACT_IDS.gateDutyCompleted]: true,
        [FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]: evaluationLevelId,
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.gateDutyAction, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.gateDutyCompleted, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.kongmingAwakens,
      transform: (nextState, event, sourceState) => {
        const withoutGateDuty = removePlayerDuty(
          nextState,
          FIRST_SLICE_DUTY_IDS.thirdVisitGateWatch,
        );
        const withReward =
          evaluationLevelId === FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable
            ? addPlayerDuty(withoutGateDuty, FIRST_SLICE_DUTY_IDS.returnEscortRearWatch)
            : withoutGateDuty;
        return appendCharacterMemory(withReward, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: stableId.memorySemantic('memory-semantic.zhangfei-observed-gate-duty'),
          topicIds: [FIRST_SLICE_RELIABILITY_TOPIC_ID],
          knowledgeFactIds: [
            FIRST_SLICE_FACT_IDS.gateDutyAction,
            FIRST_SLICE_FACT_IDS.gateDutyCompleted,
          ],
          knowledgeSource: 'witnessed',
          evaluationLevelId,
          relationKind: 'supplements',
          salience: 'high',
        });
      },
    };
  };
}

function continueAwakeningRule(): FirstSliceRule {
  return (state, action) => {
    if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.kongmingAwakens)) return null;
    return {
      eventType: 'kongming-awoke-naturally',
      payload: { actionId: action.actionId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.kongmingAwokeNaturally]: true,
        [FIRST_SLICE_FACT_IDS.playerRemainedOutsideCounsel]: true,
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.kongmingAwokeNaturally, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.playerRemainedOutsideCounsel, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.privateCounsel,
    };
  };
}

function continueDepartureRule(): FirstSliceRule {
  return (state, action) => {
    if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.privateCounsel)) return null;
    const evaluation = state.confirmedFacts[FIRST_SLICE_FACT_IDS.zhangfeiEvaluation];
    if (typeof evaluation !== 'string') return null;
    return {
      eventType: 'third-visit-completed',
      payload: { actionId: action.actionId, evaluation },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.privateCounselCompleted]: true,
        [FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]: true,
        [FIRST_SLICE_FACT_IDS.zhangfeiMemoryEchoed]: true,
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.privateCounselCompleted, source: 'told' },
        { factId: FIRST_SLICE_FACT_IDS.kongmingAgreedToServe, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.zhangfeiMemoryEchoed, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.departureEcho,
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: stableId.memorySemantic('memory-semantic.zhangfei-echoed-third-visit'),
          topicIds: [FIRST_SLICE_RELIABILITY_TOPIC_ID],
          knowledgeFactIds: [FIRST_SLICE_FACT_IDS.zhangfeiMemoryEchoed],
          knowledgeSource: 'witnessed',
          evaluationLevelId: stableId.evaluationLevel(evaluation),
          relationKind: 'supplements',
          salience: 'high',
        }),
    };
  };
}

export const ACT4_RULE_ENTRIES: FirstSliceRuleEntries = [
  [FIRST_SLICE_ACTION_IDS.takeGateDuty, takeGateDutyRule()],
  [FIRST_SLICE_ACTION_IDS.confirmOrder, confirmIntentRule(FIRST_SLICE_INTENT_IDS.restateLordOrder)],
  [
    FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
    confirmIntentRule(FIRST_SLICE_INTENT_IDS.redirectToGuardDuty),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
    confirmIntentRule(FIRST_SLICE_INTENT_IDS.reserveJudgment),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    confirmIntentRule(FIRST_SLICE_INTENT_IDS.echoImpatience),
  ],
  [
    FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
    gateDutyRule(FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet),
  ],
  [
    FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
    gateDutyRule(FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter),
  ],
  [FIRST_SLICE_ACTION_IDS.holdPosition, gateDutyRule(FIRST_SLICE_GATE_DUTIES.holdPosition)],
  [FIRST_SLICE_ACTION_IDS.continueToAwakening, continueAwakeningRule()],
  [FIRST_SLICE_ACTION_IDS.continueToDeparture, continueDepartureRule()],
];
