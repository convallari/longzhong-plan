import type { EvaluationLevelId, GameAction, GameState, SceneId } from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

import {
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_GATE_DUTIES,
  FIRST_SLICE_GATE_INCIDENTS,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_RELIABILITY_TOPIC_ID,
  FIRST_SLICE_SCENE_IDS,
} from './constants';
import { appendCharacterMemory } from './memory';
import type { FirstSliceRule } from './rule-types';
import { addPlayerDuty, removePlayerDuty } from './state';

function chooseInScene(
  state: GameState,
  action: GameAction,
  sceneId: SceneId,
): action is Extract<GameAction, { readonly type: 'choose' }> {
  return action.type === 'choose' && state.sceneId === sceneId;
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

function incidentForDuty(duty: string): string {
  if (duty === FIRST_SLICE_GATE_DUTIES.keepFollowersQuiet) {
    return FIRST_SLICE_GATE_INCIDENTS.restlessFollowers;
  }
  if (duty === FIRST_SLICE_GATE_DUTIES.checkHorsesAndPerimeter) {
    return FIRST_SLICE_GATE_INCIDENTS.startledHorse;
  }
  if (duty === FIRST_SLICE_GATE_DUTIES.holdPosition) {
    return FIRST_SLICE_GATE_INCIDENTS.curiousServant;
  }
  return FIRST_SLICE_GATE_INCIDENTS.responsiveOuterDisturbance;
}

export function selectDutyRule(duty: string): FirstSliceRule {
  return (state, action) => {
    if (!(
      chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.gateDuty) ||
      submittedTextInScene(state, action, FIRST_SLICE_SCENE_IDS.gateDuty)
    ))
      return null;
    return {
      eventType: 'outer-duty-selected',
      payload: { actionId: action.actionId, duty },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.gateDutyAction]: duty,
        [FIRST_SLICE_FACT_IDS.gateIncident]: incidentForDuty(duty),
        ...playerTextFact(action, FIRST_SLICE_FACT_IDS.playerDutyText),
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.gateDutyAction, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.gateIncident, source: 'witnessed' },
        ...(action.type === 'submit_free_text'
          ? [{ factId: FIRST_SLICE_FACT_IDS.playerDutyText, source: 'witnessed' as const }]
          : []),
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.gateIncident,
      aiCue: {
        speakerId: stableId.character('zhang-fei'),
        intentId: FIRST_SLICE_INTENT_IDS.freeExpression,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.gateDutyAction,
          FIRST_SLICE_FACT_IDS.gateIncident,
          ...(action.type === 'submit_free_text' ? [FIRST_SLICE_FACT_IDS.playerDutyText] : []),
        ],
      },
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

export function resolveIncidentRule(requiredDuty: string | null, method: string): FirstSliceRule {
  return (state, action) => {
    if (
      (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.gateIncident) &&
        !submittedTextInScene(state, action, FIRST_SLICE_SCENE_IDS.gateIncident)) ||
      (requiredDuty !== null &&
        state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction] !== requiredDuty)
    )
      return null;
    const activeDuty = String(state.confirmedFacts[FIRST_SLICE_FACT_IDS.gateDutyAction]);
    const evaluationLevelId = finalEvaluation(state);
    return {
      eventType: 'outer-duty-incident-resolved',
      payload: { actionId: action.actionId, duty: activeDuty, method, evaluationLevelId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.gateIncidentMethod]: method,
        [FIRST_SLICE_FACT_IDS.gateDutyCompleted]: true,
        [FIRST_SLICE_FACT_IDS.zhangfeiEvaluation]: evaluationLevelId,
        ...playerTextFact(action, FIRST_SLICE_FACT_IDS.playerIncidentText),
      },
      playerKnowledge: [
        { factId: FIRST_SLICE_FACT_IDS.gateIncidentMethod, source: 'witnessed' },
        { factId: FIRST_SLICE_FACT_IDS.gateDutyCompleted, source: 'witnessed' },
        ...(action.type === 'submit_free_text'
          ? [{ factId: FIRST_SLICE_FACT_IDS.playerIncidentText, source: 'witnessed' as const }]
          : []),
      ],
      sceneId: FIRST_SLICE_SCENE_IDS.kongmingAwakens,
      aiCue: {
        speakerId: stableId.character('zhang-fei'),
        intentId: FIRST_SLICE_INTENT_IDS.freeExpression,
        visibleFactIds: [
          FIRST_SLICE_FACT_IDS.gateDutyAction,
          FIRST_SLICE_FACT_IDS.gateIncident,
          FIRST_SLICE_FACT_IDS.gateIncidentMethod,
          FIRST_SLICE_FACT_IDS.gateDutyCompleted,
          ...(action.type === 'submit_free_text' ? [FIRST_SLICE_FACT_IDS.playerIncidentText] : []),
        ],
      },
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
            ...(action.type === 'submit_free_text'
              ? [FIRST_SLICE_FACT_IDS.playerIncidentText]
              : []),
          ],
          evaluationLevelId,
          relationKind: 'supplements',
          salience: 'high',
        });
      },
    };
  };
}
