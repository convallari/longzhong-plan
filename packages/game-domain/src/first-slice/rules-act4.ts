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
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_RELIABILITY_TOPIC_ID,
  FIRST_SLICE_SCENE_IDS,
} from './constants';
import { appendCharacterMemory } from './memory';
import type { FirstSliceRule, FirstSliceRuleEntries } from './rule-types';
import { resolveIncidentRule, selectDutyRule } from './rules-act4-duty';
import { addPlayerDuty } from './state';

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

function submittedTextInScene(
  state: GameState,
  action: GameAction,
  sceneId: SceneId,
): action is Extract<GameAction, { readonly type: 'submit_free_text' }> {
  return (
    action.type === 'submit_free_text' &&
    state.sceneId === sceneId &&
    action.playerText.trim().length > 0 &&
    action.playerText.length <= 280
  );
}

function playerTextFact(action: GameAction, factId: string) {
  return action.type === 'submit_free_text' ? { [factId]: action.playerText.trim() } : {};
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
    if (state.confirmedFacts[FIRST_SLICE_FACT_IDS.playerApproachText] !== undefined) return null;
    const submitted = submittedTextInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach);
    if (kind === 'observe') {
      if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach) && !submitted)
        return null;
      return {
        eventType: 'longzhong-road-observed',
        payload: { actionId: action.actionId },
        factChanges: {
          [FIRST_SLICE_FACT_IDS.observedLongzhongRoad]: true,
          ...playerTextFact(action, FIRST_SLICE_FACT_IDS.playerApproachText),
        },
        playerKnowledge: [
          { factId: FIRST_SLICE_FACT_IDS.observedLongzhongRoad, source: 'witnessed' },
          ...(submitted
            ? [{ factId: FIRST_SLICE_FACT_IDS.playerApproachText, source: 'witnessed' as const }]
            : []),
        ],
        ...(submitted
          ? {
              aiCue: {
                speakerId: stableId.character('liu-bei'),
                intentId: FIRST_SLICE_INTENT_IDS.freeApproachExpression,
                visibleFactIds: [
                  FIRST_SLICE_FACT_IDS.observedLongzhongRoad,
                  FIRST_SLICE_FACT_IDS.playerApproachText,
                ],
              },
            }
          : {}),
      };
    }
    if (
      !submitted &&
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
      payload: { actionId: action.actionId, intentId: FIRST_SLICE_INTENT_IDS.askWhyThirdVisit },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.askedWhyThirdVisit]: true,
        ...playerTextFact(action, FIRST_SLICE_FACT_IDS.playerApproachText),
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.askedWhyThirdVisit, source: 'witnessed' },
        ...(submitted
          ? [{ factId: FIRST_SLICE_FACT_IDS.playerApproachText, source: 'witnessed' as const }]
          : []),
      ],
      aiCue: {
        speakerId: stableId.character('liu-bei'),
        intentId: FIRST_SLICE_INTENT_IDS.askWhyThirdVisit,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.thirdVisitStarted,
          ...(submitted ? [FIRST_SLICE_FACT_IDS.playerApproachText] : []),
        ],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'liu-bei',
          semanticId: stableId.memorySemantic('memory-semantic.liu-bei-heard-third-visit-question'),
          topicIds: [FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: [
            FIRST_SLICE_FACT_IDS.askedWhyThirdVisit,
            ...(submitted ? [FIRST_SLICE_FACT_IDS.playerApproachText] : []),
          ],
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

const freeApproachInteractionRule: FirstSliceRule = (state, action) => {
  if (!submittedTextInScene(state, action, FIRST_SLICE_SCENE_IDS.thirdVisitApproach)) return null;
  return {
    eventType: 'player-spoke-on-longzhong-road',
    payload: { actionId: action.actionId, playerText: action.playerText },
    factChanges: { [FIRST_SLICE_FACT_IDS.playerApproachText]: action.playerText.trim() },
    playerKnowledge: [{ factId: FIRST_SLICE_FACT_IDS.playerApproachText, source: 'witnessed' }],
    aiCue: {
      speakerId: stableId.character('liu-bei'),
      intentId: FIRST_SLICE_INTENT_IDS.freeApproachExpression,
      visibleFactIds: [
        FIRST_SLICE_FACT_IDS.thirdVisitStarted,
        FIRST_SLICE_FACT_IDS.playerApproachText,
      ],
    },
    transform: (nextState, event, sourceState) =>
      appendCharacterMemory(nextState, event, sourceState, {
        characterId: 'liu-bei',
        semanticId: stableId.memorySemantic('memory-semantic.liu-bei-heard-player-on-road'),
        topicIds: [FIRST_SLICE_COMMAND_TOPIC_ID],
        knowledgeFactIds: [FIRST_SLICE_FACT_IDS.playerApproachText],
        salience: 'normal',
      }),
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

function zhangfeiPlayerKnowledge(
  action: GameAction,
  claimedFuture: boolean,
  askedWorthWaiting: boolean,
) {
  return [
    { factId: FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent, source: 'witnessed' as const },
    ...(action.type === 'submit_free_text'
      ? [{ factId: FIRST_SLICE_FACT_IDS.playerZhangfeiText, source: 'witnessed' as const }]
      : []),
    ...(claimedFuture
      ? [{ factId: FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin, source: 'witnessed' as const }]
      : []),
    ...(askedWorthWaiting
      ? [{ factId: FIRST_SLICE_FACT_IDS.playerAskedWorthWaiting, source: 'witnessed' as const }]
      : []),
  ];
}

function zhangfeiResponseFacts(action: GameAction, claimedFuture: boolean) {
  return [
    FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
    ...(action.type === 'submit_free_text' ? [FIRST_SLICE_FACT_IDS.playerZhangfeiText] : []),
    ...(claimedFuture ? [FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin] : []),
  ];
}

function confirmZhangfeiIntentRule(intentId: IntentId): FirstSliceRule {
  return (state, action) => {
    if (
      !(
        confirmInScene(state, action, FIRST_SLICE_SCENE_IDS.zhangfeiQuestion, intentId) ||
        submittedTextInScene(state, action, FIRST_SLICE_SCENE_IDS.zhangfeiQuestion)
      ) ||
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
        ...playerTextFact(action, FIRST_SLICE_FACT_IDS.playerZhangfeiText),
        ...(claimedFuture ? { [FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin]: true } : {}),
        ...(askedWorthWaiting ? { [FIRST_SLICE_FACT_IDS.playerAskedWorthWaiting]: true } : {}),
      },
      playerKnowledge: zhangfeiPlayerKnowledge(action, claimedFuture, askedWorthWaiting),
      sceneId: FIRST_SLICE_SCENE_IDS.gateDuty,
      aiCue: {
        speakerId: stableId.character('zhang-fei'),
        intentId,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
          FIRST_SLICE_FACT_IDS.noFire,
          ...zhangfeiResponseFacts(action, claimedFuture),
        ],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhang-fei',
          semanticId: claimedFuture
            ? stableId.memorySemantic('memory-semantic.zhangfei-heard-future-origin-claim')
            : intentId === FIRST_SLICE_INTENT_IDS.freeExpression
              ? stableId.memorySemantic('memory-semantic.zhangfei-heard-player-free-expression')
              : stableId.memorySemantic('memory-semantic.zhangfei-heard-player-response'),
          topicIds: claimedFuture
            ? [FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID]
            : [FIRST_SLICE_CONCERN_TOPIC_ID, FIRST_SLICE_COMMAND_TOPIC_ID],
          knowledgeFactIds: zhangfeiResponseFacts(action, claimedFuture),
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
  [FIRST_SLICE_ACTION_IDS.freeApproachInteraction, freeApproachInteractionRule],
  [FIRST_SLICE_ACTION_IDS.continueToOuterOrder, continueToOuterOrderRule],
  [FIRST_SLICE_ACTION_IDS.acceptOuterOrder, acceptOuterOrderRule],
  [
    FIRST_SLICE_ACTION_IDS.confirmOrder,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.restateLordOrder),
  ],
  [
    FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse,
    confirmZhangfeiIntentRule(FIRST_SLICE_INTENT_IDS.freeExpression),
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
  [FIRST_SLICE_ACTION_IDS.freeDutyAction, selectDutyRule(FIRST_SLICE_GATE_DUTIES.playerDescribed)],
  [
    FIRST_SLICE_ACTION_IDS.quietCalmByHand,
    resolveIncidentRule(FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet, 'incident-method.calm-by-hand'),
  ],
  [
    FIRST_SLICE_ACTION_IDS.freeIncidentAction,
    resolveIncidentRule(null, 'incident-method.player-described'),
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
