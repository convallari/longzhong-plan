import type { ActionId, GameState } from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_DUTY_IDS,
  FIRST_SLICE_EVALUATION_LEVEL_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_FOLLOWUP_MATTER_ID,
  FIRST_SLICE_REPORT_MODES,
  FIRST_SLICE_REWARD_TIERS,
  FIRST_SLICE_REWARD_VARIANTS,
  FIRST_SLICE_SCENE_IDS,
} from './constants';
import { appendCharacterMemory } from './memory';
import type { FirstSliceRule, FirstSliceRuleEntries } from './rule-types';
import { addPlayerDuty, removePlayerDuty } from './state';

interface RewardRoute {
  readonly tier: (typeof FIRST_SLICE_REWARD_TIERS)[keyof typeof FIRST_SLICE_REWARD_TIERS];
  readonly variant: (typeof FIRST_SLICE_REWARD_VARIANTS)[keyof typeof FIRST_SLICE_REWARD_VARIANTS];
  readonly levelId: (typeof FIRST_SLICE_EVALUATION_LEVEL_IDS)[keyof typeof FIRST_SLICE_EVALUATION_LEVEL_IDS];
  readonly toldSource?: {
    readonly tellerCharacterId: 'cottage-boy' | 'liu-bei';
    readonly factId: (typeof FIRST_SLICE_FACT_IDS)[keyof typeof FIRST_SLICE_FACT_IDS];
  };
}

function routeFor(state: GameState): RewardRoute {
  const facts = state.confirmedFacts;
  if (facts[FIRST_SLICE_FACT_IDS.encountered] !== true) {
    return {
      tier: FIRST_SLICE_REWARD_TIERS.unnoticed,
      variant: FIRST_SLICE_REWARD_VARIANTS.unnoticed,
      levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.unnoticed,
      toldSource: {
        tellerCharacterId: 'cottage-boy',
        factId: FIRST_SLICE_FACT_IDS.deliveryWithoutDisturbance,
      },
    };
  }
  if (facts[FIRST_SLICE_FACT_IDS.reportMode] === FIRST_SLICE_REPORT_MODES.keepClaim) {
    return {
      tier: FIRST_SLICE_REWARD_TIERS.recognized,
      variant: FIRST_SLICE_REWARD_VARIANTS.keepClaim,
      levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.recognized,
      toldSource: {
        tellerCharacterId: 'liu-bei',
        factId: FIRST_SLICE_FACT_IDS.reportClaimMaintained,
      },
    };
  }
  if (facts[FIRST_SLICE_FACT_IDS.reportMode] === FIRST_SLICE_REPORT_MODES.inflatedCorrected) {
    return {
      tier: FIRST_SLICE_REWARD_TIERS.worthAskingAgain,
      variant: FIRST_SLICE_REWARD_VARIANTS.repair,
      levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain,
      toldSource: {
        tellerCharacterId: 'liu-bei',
        factId: FIRST_SLICE_FACT_IDS.reportCorrected,
      },
    };
  }
  if (
    facts[FIRST_SLICE_FACT_IDS.groundedEvidence] === true &&
    facts[FIRST_SLICE_FACT_IDS.reportMode] === FIRST_SLICE_REPORT_MODES.accuratePrivate &&
    facts[FIRST_SLICE_FACT_IDS.discretionObserved] === true
  ) {
    return {
      tier: FIRST_SLICE_REWARD_TIERS.trustedForSmallTask,
      variant: FIRST_SLICE_REWARD_VARIANTS.trustedForSmallTask,
      levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.trustedForSmallTask,
      toldSource: {
        tellerCharacterId: 'liu-bei',
        factId: FIRST_SLICE_FACT_IDS.accuratePrivateReport,
      },
    };
  }
  if (facts[FIRST_SLICE_FACT_IDS.groundedEvidence] === true) {
    return {
      tier: FIRST_SLICE_REWARD_TIERS.worthAskingAgain,
      variant: FIRST_SLICE_REWARD_VARIANTS.worthAskingAgain,
      levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.worthAskingAgain,
    };
  }
  return {
    tier: FIRST_SLICE_REWARD_TIERS.recognized,
    variant: FIRST_SLICE_REWARD_VARIANTS.recognized,
    levelId: FIRST_SLICE_EVALUATION_LEVEL_IDS.recognized,
  };
}

function courtyardRule(): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'choose' ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.courtyardWait ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.courtyardReliability] !== undefined
    ) {
      return null;
    }
    const route = routeFor(state);
    return {
      eventType: 'identity-reveal-resolved',
      payload: {
        actionId: action.actionId,
        rewardTier: route.tier,
        rewardVariant: route.variant,
        ...(route.toldSource === undefined ? {} : { toldSource: route.toldSource }),
      },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.courtyardReliability]: true,
        [FIRST_SLICE_FACT_IDS.courtyardAction]: action.actionId,
        [FIRST_SLICE_FACT_IDS.identityRevealed]: true,
        [FIRST_SLICE_FACT_IDS.rewardTier]: route.tier,
        [FIRST_SLICE_FACT_IDS.rewardVariant]: route.variant,
      },
      sceneId: FIRST_SLICE_SCENE_IDS.sliceReward,
      aiCue: {
        intent: `presentation.first-slice.${route.variant}`,
        visibleFactKeys: [
          FIRST_SLICE_FACT_IDS.selectedMaterial,
          FIRST_SLICE_FACT_IDS.reportMode,
          FIRST_SLICE_FACT_IDS.courtyardAction,
        ],
      },
      transform: (nextState, event, sourceState) => {
        const prepared =
          route.variant === FIRST_SLICE_REWARD_VARIANTS.keepClaim
            ? removePlayerDuty(nextState, FIRST_SLICE_DUTY_IDS.futureQuestionCandidate)
            : nextState;
        const matterChange =
          route.tier === FIRST_SLICE_REWARD_TIERS.trustedForSmallTask
            ? { kind: 'resolve' as const, matterId: FIRST_SLICE_FOLLOWUP_MATTER_ID }
            : null;
        return appendCharacterMemory(prepared, event, sourceState, {
          characterId: 'zhuge-liang',
          semanticId: stableId.memorySemantic('memory-semantic.identity-reveal-resolved'),
          knowledgeFactIds: route.toldSource === undefined ? [] : [route.toldSource.factId],
          knowledgeSource: 'told',
          evaluationLevelId: route.levelId,
          ...(matterChange === null ? {} : { matterChange }),
          relationKind:
            route.variant === FIRST_SLICE_REWARD_VARIANTS.keepClaim ? 'reconsiders' : 'supplements',
          salience: 'high',
        });
      },
    };
  };
}

function acceptScrollRule(): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'choose' ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.sliceReward ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.rewardTier] !==
        FIRST_SLICE_REWARD_TIERS.trustedForSmallTask ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollAccepted] !== undefined
    ) {
      return null;
    }
    return {
      eventType: 'sealed-scroll-accepted',
      payload: { actionId: action.actionId },
      factChanges: { [FIRST_SLICE_FACT_IDS.sealedScrollAccepted]: true },
      transform: (nextState, event, sourceState) => {
        const withoutCandidate = removePlayerDuty(
          nextState,
          FIRST_SLICE_DUTY_IDS.futureQuestionCandidate,
        );
        return appendCharacterMemory(
          addPlayerDuty(withoutCandidate, FIRST_SLICE_DUTY_IDS.sealedScrollCourier),
          event,
          sourceState,
          {
            characterId: 'zhuge-liang',
            semanticId: stableId.memorySemantic('memory-semantic.sealed-scroll-entrusted'),
            relationKind: 'supplements',
            salience: 'high',
          },
        );
      },
    };
  };
}

function repeatInstructionRule(): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'choose' ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.sliceReward ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollAccepted] !== true ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollInstructionRepeated] !== undefined ||
      !state.playerState.dutyIds.includes(FIRST_SLICE_DUTY_IDS.sealedScrollCourier)
    ) {
      return null;
    }
    return {
      eventType: 'sealed-scroll-instruction-repeated',
      payload: { actionId: action.actionId },
      factChanges: { [FIRST_SLICE_FACT_IDS.sealedScrollInstructionRepeated]: true },
      sceneId: FIRST_SLICE_SCENE_IDS.newyeHandover,
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(nextState, event, sourceState, {
          characterId: 'zhuge-liang',
          semanticId: stableId.memorySemantic('memory-semantic.sealed-scroll-instruction-repeated'),
          relationKind: 'supplements',
        }),
    };
  };
}

function deliverScrollRule(): FirstSliceRule {
  return (state, action) => {
    if (
      action.type !== 'choose' ||
      state.sceneId !== FIRST_SLICE_SCENE_IDS.newyeHandover ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollInstructionRepeated] !== true ||
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.sealedScrollDelivered] !== undefined ||
      !state.playerState.dutyIds.includes(FIRST_SLICE_DUTY_IDS.sealedScrollCourier)
    ) {
      return null;
    }
    return {
      eventType: 'sealed-scroll-delivered',
      payload: { actionId: action.actionId },
      factChanges: {
        [FIRST_SLICE_FACT_IDS.sealedScrollDelivered]: true,
        [FIRST_SLICE_FACT_IDS.sealedScrollDutyFulfilled]: true,
      },
      transform: (nextState, event, sourceState) =>
        appendCharacterMemory(
          removePlayerDuty(nextState, FIRST_SLICE_DUTY_IDS.sealedScrollCourier),
          event,
          sourceState,
          {
            characterId: 'liu-bei',
            semanticId: stableId.memorySemantic('memory-semantic.sealed-scroll-delivered'),
            salience: 'high',
          },
        ),
    };
  };
}

function entry(actionId: ActionId, rule: FirstSliceRule) {
  return [actionId, rule] as const;
}

export const ACT4_RULE_ENTRIES: FirstSliceRuleEntries = [
  entry(FIRST_SLICE_ACTION_IDS.courtyardDirectDeescalation, courtyardRule()),
  entry(FIRST_SLICE_ACTION_IDS.courtyardGuanyuSupport, courtyardRule()),
  entry(FIRST_SLICE_ACTION_IDS.courtyardHoldPosition, courtyardRule()),
  entry(FIRST_SLICE_ACTION_IDS.acceptSealedScroll, acceptScrollRule()),
  entry(FIRST_SLICE_ACTION_IDS.repeatSealedScrollInstruction, repeatInstructionRule()),
  entry(FIRST_SLICE_ACTION_IDS.deliverSealedScroll, deliverScrollRule()),
];
