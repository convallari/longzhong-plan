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
  FIRST_SLICE_FUTURE_CLAIM_MATTER_ID,
  FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID,
  FIRST_SLICE_GATE_DUTIES,
  FIRST_SLICE_GATE_INCIDENTS,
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

function confirmInScene(
  state: GameState,
  action: GameAction,
  sceneId: SceneId,
  intentId: IntentId,
): action is Extract<GameAction, { readonly type: 'confirm_intent' }> {
  return (
    action.type === 'confirm_intent' && action.intentId === intentId && state.sceneId === sceneId
  );
}

const awakenIntoHistoryRule: FirstSliceRule = (state, action) => {
  if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.memoryAwakening)) return null;
  return {
    eventType: 'player-awoke-in-history',
    payload: { actionId: action.actionId },
    factChanges: {
      [FIRST_SLICE_FACT_IDS.playerAwokeInHistory]: true,
      [FIRST_SLICE_FACT_IDS.fragmentedFutureMemory]: true,
      [FIRST_SLICE_FACT_IDS.thirdVisitStarted]: true,
    },
    playerKnowledge: [
      { factId: FIRST_SLICE_FACT_IDS.playerAwokeInHistory, source: 'witnessed' },
      { factId: FIRST_SLICE_FACT_IDS.fragmentedFutureMemory, source: 'inferred' },
      { factId: FIRST_SLICE_FACT_IDS.thirdVisitStarted, source: 'witnessed' },
    ],
    sceneId: FIRST_SLICE_SCENE_IDS.thirdVisitApproach,
  };
};

function optionalApproachRule(kind: 'observe' | 'ask'): FirstSliceRule {
  return (state, action) => {
    if (kind === 'observe') {
      if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach)) return null;
      return {
        eventType: 'longzhong-road-observed',
        payload: { actionId: action.actionId },
        factChanges: { [FIRST_SLICE_FACT_IDS.observedLongzhongRoad]: true },
        playerKnowledge: [
          { factId: FIRST_SLICE_FACT_IDS.observedLongzhongRoad, source: 'witnessed' },
        ],
      };
    }
    if (
      !confirmInScene(
        state,
        action,
        FIRST_SLICE_SCENE_IDS.thirdVisitApproach,
        FIRST_SLICE_INTENT_IDS.askWhyThirdVisit,
      )
    )
      return null;
    return {
      eventType: 'player-asked-about-third-visit',
      payload: { actionId: action.actionId, intentId: action.intentId },
      factChanges: { [FIRST_SLICE_FACT_IDS.askedWhyThirdVisit]: true },
      playerKnowledge: [{ factId: FIRST_SLICE_FACT_IDS.askedWhyThirdVisit, source: 'witnessed' }],
      aiCue: {
        speakerId: stableId.character('liu-bei'),
        intentId: action.intentId,
        visibleFactIds: [FIRST_SLICE_FACT_IDS.thirdVisitStarted],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'liu-bei',
          semanticId: stableId.memorySemantic('memory-semantic.liu-bei-heard-third-visit-question'),
          topicIds: [FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: [FIRST_SLICE_FACT_IDS.askedWhyThirdVisit],
          salience: 'normal',
        }),
    };
  };
}

const continueToOuterOrderRule: FirstSliceRule = (state, action) => {
  if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach)) return null;
  return {
    eventType: 'third-visit-party-reached-cottage',
    payload: { actionId: action.actionId },
    factChanges: { [FIRST_SLICE_FACT_IDS.playerAtOuterPost]: true },
    playerKnowledge: [{ factId: FIRST_SLICE_FACT_IDS.playerAtOuterPost, source: 'witnessed' }],
    sceneId: FIRST_SLICE_SCENE_IDS.outerOrder,
  };
};

const acceptOuterOrderRule: FirstSliceRule = (state, action) => {
  if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.outerOrder)) return null;
  return {
    eventType: 'outer-duty-accepted-after-guanyu-restrained-zhangfei',
    payload: { actionId: action.actionId },
    factChanges: {
      [FIRST_SLICE_FACT_IDS.outerOrderAccepted]: true,
      [FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu]: true,
      [FIRST_SLICE_FACT_IDS.noFire]: true,
    },
    playerKnowledge: [
      { factId: FIRST_SLICE_FACT_IDS.outerOrderAccepted, source: 'witnessed' },
      { factId: FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu, source: 'witnessed' },
      { factId: FIRST_SLICE_FACT_IDS.noFire, source: 'witnessed' },
    ],
    sceneId: FIRST_SLICE_SCENE_IDS.zhangfeiQuestion,
    transform: (nextState, event, sourceState) =>
      appendCharacterMemory(
        addPlayerDuty(nextState, FIRST_SLICE_DUTY_IDS.thirdVisitOuterDuty),
        event,
        sourceState,
        {
          characterId: 'zhang-fei',
          semanticId: stableId.memorySemantic('memory-semantic.zhangfei-restrained-at-cottage'),
          topicIds: [FIRST_SLICE_CONCERN_TOPIC_ID, FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: [
            FIRST_SLICE_FACT_IDS.outerOrderAccepted,
            FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
            FIRST_SLICE_FACT_IDS.noFire,
          ],
          salience: 'high',
        },
      ),
  };
};

function initialEvaluation(intentId: IntentId): EvaluationLevelId {
  if (intentId === FIRST_SLICE_INTENT_IDS.echoImpatience) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.unproven;
  }
  if (intentId === FIRST_SLICE_INTENT_IDS.claimFutureOrigin) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.wary;
  }
  return FIRST_SLICE_EVALUATION_LEVEL_IDS.steady;
}

function confirmZhangfeiIntentRule(intentId: IntentId): FirstSliceRule {
  return (state, action) => {
    if (
      !confirmInScene(state, action, FIRST_SLICE_SCENE_IDS.zhangfeiQuestion, intentId) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent] !== undefined
    )
      return null;
    const claimedFuture = intentId === FIRST_SLICE_INTENT_IDS.claimFutureOrigin;
    const askedWorthWaiting = intentId === FIRST_SLICE_INTENT_IDS.askWorthWaiting;
    return {
      eventType: 'player-response-confirmed',
      payload: { actionId: action.actionId, intentId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent]: intentId,
        ...(claimedFuture ? { [FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin]: true } : {}),
        ...(askedWorthWaiting ? { [FIRST_SLICE_FACT_IDS.playerAskedWorthWaiting]: true } : {}),
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent, source: 'witnessed' },
        ...(claimedFuture
          ? [
              {
                factId: FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin,
                source: 'witnessed' as const,
              },
            ]
          : []),
        ...(askedWorthWaiting
          ? [{ factId: FIRST_SLICE_FACT_IDS.playerAskedWorthWaiting, source: 'witnessed' as const }]
          : []),
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.gateDuty,
      aiCue: {
        speakerId: stableId.character('zhang-fei'),
        intentId,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
          FIRST_SLICE_FACT_IDS.noFire,
          FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
          ...(claimedFuture ? [FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin] : []),
        ],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: claimedFuture
            ? stableId.memorySemantic('memory-semantic.zhangfei-heard-future-origin-claim')
            : stableId.memorySemantic('memory-semantic.zhangfei-heard-player-response'),
          topicIds: claimedFuture
            ? [FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID]
            : [FIRST_SLICE_CONCERN_TOPIC_ID, FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: [
            FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
            ...(claimedFuture ? [FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin] : []),
          ],
          evaluationLevelId: initialEvaluation(intentId),
          ...(claimedFuture
            ? {
                matterChange: {
                  kind: 'open' as const,
                  matterId: FIRST_SLICE_FUTURE_CLAIM_MATTER_ID,
                },
                matterTopicId: FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID,
              }
            : {}),
          salience: 'high',
        }),
    };
  };
}

function incidentForDuty(duty: string): string {
  if (duty === FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet) {
    return FIRST_SLICE_GATE_INCIDENTS.restlessFollowers;
  }
  if (duty === FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter) {
    return FIRST_SLICE_GATE_INCIDENTS.startledHorse;
  }
  return FIRST_SLICE_GATE_INCIDENTS.curiousServant;
}

function selectDutyRule(duty: string): FirstSliceRule {
  return (state, action) => {
    if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.gateDuty)) return null;
    return {
      eventType: 'outer-duty-selected',
      payload: { actionId: action.actionId, duty },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.gateDutyAction]: duty,
        [FIRST_SLICE_FACT_IDS.gateIncident]: incidentForDuty(duty),
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.gateDutyAction, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.gateIncident, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.gateIncident,
    };
  };
}

function finalEvaluation(state: GameState): EvaluationLevelId {
  const intent = state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent];
  if (intent === FIRST_SLICE_INTENT_IDS.echoImpatience) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.repairing;
  }
  if (intent === FIRST_SLICE_INTENT_IDS.claimFutureOrigin) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.wary;
  }
  if (intent === FIRST_SLICE_INTENT_IDS.remainSilent) {
    return FIRST_SLICE_EVALUATION_LEVEL_IDS.steady;
  }
  return FIRST_SLICE_EVALUATION_LEVEL_IDS.reliable;
}

function continuationDuty(state: GameState) {
  const duty = state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction];
  if (duty === FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet) {
    return FIRST_SLICE_DUTY_IDS.returnEscortRearOrder;
  }
  if (duty === FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter) {
    return FIRST_SLICE_DUTY_IDS.returnEscortRouteWatch;
  }
  return FIRST_SLICE_DUTY_IDS.returnEscortClosePost;
}

function resolveIncidentRule(requiredDuty: string, method: string): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.gateIncident) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction] !== requiredDuty
    )
      return null;
    const evaluationLevelId = finalEvaluation(state);
    return {
      eventType: 'outer-duty-incident-resolved',
      payload: { actionId: action.actionId, duty: requiredDuty, method, evaluationLevelId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.gateIncidentMethod]: method,
        [FIRST_SLICE_FACT_IDS.gateDutyCompleted]: true,
        [FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]: evaluationLevelId,
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.gateIncidentMethod, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.gateDutyCompleted, source: 'witnessed' },
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.kongmingAwakens,
      transform: (nextState, event, sourceState) => {
        const withoutOuterDuty = removePlayerDuty(
          nextState,
          FIRST_SLICE_DUTY_IDS.thirdVisitOuterDuty,
        );
        const withContinuation =
          evaluationLevelId === FIRST_SLICE_EVALUATION_LEVEL_IDS.repairing
            ? withoutOuterDuty
            : addPlayerDuty(withoutOuterDuty, continuationDuty(state));
        return appendCharacterMemory(withContinuation, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: stableId.memorySemantic('memory-semantic.zhangfei-observed-outer-duty'),
          topicIds: [FIRST_SLICE_RELIABILITY_TOPIC_ID],
          knowledgeFactIds: [
            FIRST_SLICE_FACT_IDS.gateDutyAction,
            FIRST_SLICE_FACT_IDS.gateIncidentMethod,
            FIRST_SLICE_FACT_IDS.gateDutyCompleted,
          ],
          evaluationLevelId,
          relationKind: 'supplements',
          salience: 'high',
        });
      },
    };
  };
}

const continueAwakeningRule: FirstSliceRule = (state, action) => {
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

const continueDepartureRule: FirstSliceRule = (state, action) => {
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
        topicIds: [FIRST_SLICE_RELIABILITY_TOPIC_ID, FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID],
        knowledgeFactIds: [FIRST_SLICE_FACT_IDS.zhangfeiMemoryEchoed],
        evaluationLevelId: stableId.evaluationLevel(evaluation),
        relationKind: 'supplements',
        salience: 'high',
      }),
  };
};

export const ACT4_RULE_ENTRIES: FirstSliceRuleEntries = [
  [FIRST_SLICE_ACTION_IDS.awakenIntoHistory, awakenIntoHistoryRule],
  [FIRST_SLICE_ACTION_IDS.observeLongzhongRoad, optionalApproachRule('observe')],
  [FIRST_SLICE_ACTION_IDS.askWhyThirdVisit, optionalApproachRule('ask')],
  [FIRST_SLICE_ACTION_IDS.continueToOuterOrder, continueToOuterOrderRule],
  [FIRST_SLICE_ACTION_IDS.acceptOuterOrder, acceptOuterOrderRule],
  [
    FIRST_SLICE_ACTION_IDS.confirmOrder,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.restateLordOrder),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.redirectToGuardDuty),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.reserveJudgment),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.echoImpatience),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmSilence,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.remainSilent),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.claimFutureOrigin),
  ],
  [
    FIRST_SLICE_ACTION_IDS.confirmAskWorthWaiting,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.askWorthWaiting),
  ],
  [
    FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
    selectDutyRule(FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet),
  ],
  [
    FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
    selectDutyRule(FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter),
  ],
  [FIRST_SLICE_ACTION_IDS.holdPosition, selectDutyRule(FIRST_SLICE_GATE_DUTIES.holdPosition)],
  [
    FIRST_SLICE_ACTION_IDS.quietCalmByHand,
    resolveIncidentRule(FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet, 'incident-method.calm-by-hand'),
  ],
  [
    FIRST_SLICE_ACTION_IDS.quietSplitFollowers,
    resolveIncidentRule(
      FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet,
      'incident-method.split-followers',
    ),
  ],
  [
    FIRST_SLICE_ACTION_IDS.perimeterLeadRestlessHorse,
    resolveIncidentRule(
      FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter,
      'incident-method.lead-restless-horse',
    ),
  ],
  [
    FIRST_SLICE_ACTION_IDS.perimeterCheckTrail,
    resolveIncidentRule(
      FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter,
      'incident-method.check-trail',
    ),
  ],
  [
    FIRST_SLICE_ACTION_IDS.holdStopCuriousServant,
    resolveIncidentRule(
      FIRST_SLICE_GATE_DUTIES.holdPosition,
      'incident-method.stop-curious-servant',
    ),
  ],
  [
    FIRST_SLICE_ACTION_IDS.holdRepositionSilently,
    resolveIncidentRule(
      FIRST_SLICE_GATE_DUTIES.holdPosition,
      'incident-method.reposition-silently',
    ),
  ],
  [FIRST_SLICE_ACTION_IDS.continueToAwakening, continueAwakeningRule],
  [FIRST_SLICE_ACTION_IDS.continueToDeparture, continueDepartureRule],
];
