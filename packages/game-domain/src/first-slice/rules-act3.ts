import type { ActionId, GameAction, GameState, IntentId } from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

import type { TransitionSpec } from '../transition';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_ACT_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_FOLLOWUP_MATTER_ID,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_MATERIAL_IDS,
  FIRST_SLICE_PROCEDURE_IDS,
  FIRST_SLICE_REPORT_MODES,
  FIRST_SLICE_SCENE_IDS,
} from './constants';
import { appendCharacterMemory } from './memory';
import type { FirstSliceRule, FirstSliceRuleEntries } from './rule-types';
import { addPlayerDuty } from './state';

function chooseInScene(
  state: GameState,
  action: GameAction,
  sceneId: string,
): action is Extract<GameAction, { type: 'choose' }> {
  return action.type === 'choose' && state.sceneId === sceneId;
}

function boundaryRule(): FirstSliceRule {
  return (state, action) => {
    if (!chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.authorizedDelivery)) return null;
    return {
      eventType: 'delivery-authorized',
      payload: { actionId: action.actionId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.deliveryAuthorized]: true,
        [FIRST_SLICE_FACT_IDS.deliveryBoundaryChoice]: action.actionId,
      },
      sceneId: FIRST_SLICE_SCENE_IDS.deliveryPreparation,
    };
  };
}

function materialRule(materialId: string): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.deliveryPreparation) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.selectedMaterial] !== undefined
    ) {
      return null;
    }
    return {
      eventType: 'delivery-material-selected',
      payload: { actionId: action.actionId, materialId },
      factChanges: { [FIRST_SLICE_FACT_IDS.selectedMaterial]: materialId },
    };
  };
}

function procedureRule(procedureId: string, encountered: boolean): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.deliveryPreparation) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.selectedMaterial] === undefined ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.deliveryProcedure] !== undefined
    ) {
      return null;
    }
    return {
      eventType: 'delivery-receipt-confirmed',
      payload: { actionId: action.actionId, procedureId, encountered },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.deliveryProcedure]: procedureId,
        [FIRST_SLICE_FACT_IDS.receiptConfirmed]: true,
        [FIRST_SLICE_FACT_IDS.deliveryWithoutDisturbance]: true,
        [FIRST_SLICE_FACT_IDS.encountered]: encountered,
      },
      sceneId: encountered
        ? FIRST_SLICE_SCENE_IDS.unnamedCultivator
        : FIRST_SLICE_SCENE_IDS.returnReport,
    };
  };
}

function confirmedIntentRule(intentId: IntentId): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'confirm_intent' ||
      action.intentId !== intentId ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.unnamedCultivator ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedIntent] !== undefined
    ) {
      return null;
    }
    return {
      eventType: 'player-intent-confirmed',
      payload: { actionId: action.actionId, intentId },
      factChanges: { [FIRST_SLICE_FACT_IDS.confirmedIntent]: intentId },
      aiCue: {
        intent: intentId,
        visibleFactKeys: [FIRST_SLICE_FACT_IDS.selectedMaterial],
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhuge-liang',
          semanticId: stableId.memorySemantic('memory-semantic.player-intent-confirmed'),
          knowledgeFactIds: [FIRST_SLICE_FACT_IDS.confirmedIntent],
          knowledgeSource: 'witnessed',
          salience: 'high',
        }),
    };
  };
}

function followupRule(intentId: IntentId): FirstSliceRule {
  return (state, action) => {
    if (!isAllowedFollowup(state, action, intentId)) return null;
    const primaryIntent = state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedIntent];
    const grounded =
      primaryIntent === FIRST_SLICE_INTENT_IDS.groundedObservation ||
      intentId === FIRST_SLICE_INTENT_IDS.provideEvidence;
    return followupTransition(action, intentId, grounded);
  };
}

function isAllowedFollowup(
  state: GameState,
  action: GameAction,
  intentId: IntentId,
): action is Extract<GameAction, { readonly type: 'confirm_intent' }> {
  return (
    action.type === 'confirm_intent' &&
    action.intentId === intentId &&
    state.sceneId === FIRST_SLICE_SCENE_IDS.unnamedCultivator &&
    state.confirmedFacts[FIRST_SLICE_FACT_IDS.confirmedIntent] !== undefined &&
    state.confirmedFacts[FIRST_SLICE_FACT_IDS.encounterCompleted] === undefined
  );
}

function followupTransition(
  action: Extract<GameAction, { type: 'confirm_intent' }>,
  intentId: IntentId,
  grounded: boolean,
): TransitionSpec {
  const levelId = grounded
    ? FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain
    : FIRST_SLICE_EVALUATION_LEVEL_IDS.recognized;
  return {
    eventType: 'encounter-completed',
    payload: { actionId: action.actionId, intentId, grounded },
    factChanges: {
      [FIRST_SLICE_FACT_IDS.groundedEvidence]: grounded,
      [FIRST_SLICE_FACT_IDS.encounterCompleted]: true,
    },
    sceneId: FIRST_SLICE_SCENE_IDS.returnReport,
    aiCue: {
      intent: intentId,
      visibleFactKeys: [
        FIRST_SLICE_FACT_IDS.selectedMaterial,
        FIRST_SLICE_FACT_IDS.confirmedIntent,
      ],
    },
    transform: (nextState, event, sourceState) => {
      const withDuty = grounded
        ? addPlayerDuty(nextState, FIRST_SLICE_DUTY_IDS.futureQuestionCandidate)
        : nextState;
      return appendCharacterMemory(withDuty, event, sourceState, {
        characterId: 'zhuge-liang',
        semanticId: stableId.memorySemantic('memory-semantic.encounter-completed'),
        evaluationLevelId: levelId,
        matterChange: {
          kind: 'open',
          matterId: FIRST_SLICE_FOLLOWUP_MATTER_ID,
          dueSceneId: FIRST_SLICE_SCENE_IDS.identityReveal,
        },
        relationKind: 'supplements',
        salience: 'high',
      });
    },
  };
}

function reportRule(mode: string, eventType: string): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.returnReport) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.reportMode] !== undefined
    ) {
      return null;
    }
    const accurate = mode === FIRST_SLICE_REPORT_MODES.accuratePrivate;
    const inflated = mode === FIRST_SLICE_REPORT_MODES.inflated;
    return {
      eventType,
      payload: { actionId: action.actionId, reportMode: mode },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.reportMode]: mode,
        [FIRST_SLICE_FACT_IDS.discretionObserved]: accurate,
        ...(accurate ? { [FIRST_SLICE_FACT_IDS.accuratePrivateReport]: true } : {}),
      },
      sceneId: inflated ? FIRST_SLICE_SCENE_IDS.returnReport : FIRST_SLICE_SCENE_IDS.courtyardWait,
      actId: inflated ? FIRST_SLICE_ACT_IDS.secondVisit : FIRST_SLICE_ACT_IDS.thirdVisit,
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'liu-bei',
          semanticId: stableId.memorySemantic(`memory-semantic.${eventType}`),
          salience: inflated ? 'high' : 'normal',
        }),
    };
  };
}

function correctionRule(corrected: boolean): FirstSliceRule {
  return (state, action) => {
    if (
      !chooseInScene(state, action, FIRST_SLICE_SCENE_IDS.returnReport) ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.reportMode] !== FIRST_SLICE_REPORT_MODES.inflated
    ) {
      return null;
    }
    const mode = corrected
      ? FIRST_SLICE_REPORT_MODES.inflatedCorrected
      : FIRST_SLICE_REPORT_MODES.keepClaim;
    const resultFact = corrected
      ? FIRST_SLICE_FACT_IDS.reportCorrected
      : FIRST_SLICE_FACT_IDS.reportClaimMaintained;
    const eventType = corrected ? 'report-corrected' : 'report-claim-maintained';
    return {
      eventType,
      payload: { actionId: action.actionId, corrected },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.reportMode]: mode,
        [FIRST_SLICE_FACT_IDS.discretionObserved]: false,
        [resultFact]: true,
      },
      actId: FIRST_SLICE_ACT_IDS.thirdVisit,
      sceneId: FIRST_SLICE_SCENE_IDS.courtyardWait,
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'liu-bei',
          semanticId: stableId.memorySemantic(`memory-semantic.${eventType}`),
          relationKind: corrected ? 'corrects' : 'supplements',
          salience: 'high',
        }),
    };
  };
}

function entry(actionId: ActionId, rule: FirstSliceRule) {
  return [actionId, rule] as const;
}

export const ACT3_RULE_ENTRIES: FirstSliceRuleEntries = [
  ...[
    FIRST_SLICE_ACTION_IDS.askDeliveryRecipient,
    FIRST_SLICE_ACTION_IDS.askDeliveryIntrusion,
    FIRST_SLICE_ACTION_IDS.askDeliveryReport,
    FIRST_SLICE_ACTION_IDS.acceptDelivery,
  ].map((actionId) => entry(actionId, boundaryRule())),
  entry(
    FIRST_SLICE_ACTION_IDS.selectSincereIntent,
    materialRule(FIRST_SLICE_MATERIAL_IDS.sincereIntent),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.selectRecentBattle,
    materialRule(FIRST_SLICE_MATERIAL_IDS.recentBattle),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.selectLocalConditions,
    materialRule(FIRST_SLICE_MATERIAL_IDS.localConditions),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.leaveWithServant,
    procedureRule(FIRST_SLICE_PROCEDURE_IDS.leaveWithServant, false),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.verifyReceipt,
    procedureRule(FIRST_SLICE_PROCEDURE_IDS.verifyReceipt, true),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
    confirmedIntentRule(FIRST_SLICE_INTENT_IDS.groundedObservation),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.answerVirtueAffirmation,
    confirmedIntentRule(FIRST_SLICE_INTENT_IDS.virtueAffirmation),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.answerRoleBounded,
    confirmedIntentRule(FIRST_SLICE_INTENT_IDS.roleBounded),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.followupProvideEvidence,
    followupRule(FIRST_SLICE_INTENT_IDS.provideEvidence),
  ),
  entry(FIRST_SLICE_ACTION_IDS.followupAskClarify, followupRule(FIRST_SLICE_INTENT_IDS.askClarify)),
  entry(
    FIRST_SLICE_ACTION_IDS.followupCloseRespectfully,
    followupRule(FIRST_SLICE_INTENT_IDS.closeRespectfully),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.reportAccuratePrivate,
    reportRule(FIRST_SLICE_REPORT_MODES.accuratePrivate, 'report-accurate-private'),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.reportReceiptOnly,
    reportRule(FIRST_SLICE_REPORT_MODES.receiptOnly, 'report-receipt-only'),
  ),
  entry(
    FIRST_SLICE_ACTION_IDS.reportInflated,
    reportRule(FIRST_SLICE_REPORT_MODES.inflated, 'report-inflated'),
  ),
  entry(FIRST_SLICE_ACTION_IDS.correctInflatedReport, correctionRule(true)),
  entry(FIRST_SLICE_ACTION_IDS.keepInflatedClaim, correctionRule(false)),
];
