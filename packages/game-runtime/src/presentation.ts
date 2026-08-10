import {
  FIRST_VERTICAL_SLICE_CONTENT,
  type ContentChoiceOption,
  type ContentFactCondition,
  type ContentLineId,
  type ContentPresentationPhase,
  type ContentSpreadId,
  type ContentVariantId,
  type ContentVariantSelector,
} from '@longzhong/chapter-content';
import {
  MAX_AI_PLAYER_TEXT_LENGTH,
  parseGameAction,
  parseGameState,
  stableId,
  type CommandId,
  type GameAction,
  type GameState,
  type JsonValue,
} from '@longzhong/contracts';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_SCENE_IDS,
  decideFirstSliceAction,
} from '@longzhong/game-domain';

import type {
  FirstSliceRuntimeLine,
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
} from './types';
import { physicalFolioStart } from './presentation-folios';

export const FIRST_SLICE_CHAPTER_SUMMARY =
  FIRST_VERTICAL_SLICE_CONTENT.playerContext.chapterSummary;

const PLAYER_TURN_FACTS = [
  {
    factId: FIRST_SLICE_FACT_IDS.playerApproachText,
    turnId: 'player-turn.approach',
    continuityId: 'continuity.act4.introduction',
  },
  {
    factId: FIRST_SLICE_FACT_IDS.playerZhangfeiText,
    turnId: 'player-turn.zhangfei-response',
    continuityId: 'continuity.act4.cottage-outside',
  },
  {
    factId: FIRST_SLICE_FACT_IDS.playerDutyText,
    turnId: 'player-turn.outer-duty',
    continuityId: 'continuity.act4.cottage-outside',
  },
  {
    factId: FIRST_SLICE_FACT_IDS.playerIncidentText,
    turnId: 'player-turn.incident-response',
    continuityId: 'continuity.act4.cottage-outside',
  },
] as const;

function playerTurns(state: GameState) {
  return PLAYER_TURN_FACTS.flatMap(({ factId, turnId, continuityId }) => {
    const value = state.confirmedFacts[factId];
    return typeof value === 'string' ? [{ turnId, continuityId, text: value }] : [];
  });
}

function savedPlayerTextForAction(state: GameState, actionId: string): string | null {
  const groups = [
    {
      actions: [
        FIRST_SLICE_ACTION_IDS.observeLongzhongRoad,
        FIRST_SLICE_ACTION_IDS.askWhyThirdVisit,
        FIRST_SLICE_ACTION_IDS.freeApproachInteraction,
      ],
      factId: FIRST_SLICE_FACT_IDS.playerApproachText,
    },
    {
      actions: [
        FIRST_SLICE_ACTION_IDS.confirmOrder,
        FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
        FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
        FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
        FIRST_SLICE_ACTION_IDS.confirmSilence,
        FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
        FIRST_SLICE_ACTION_IDS.confirmAskWorthWaiting,
        FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse,
      ],
      factId: FIRST_SLICE_FACT_IDS.playerZhangfeiText,
    },
    {
      actions: [
        FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
        FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
        FIRST_SLICE_ACTION_IDS.holdPosition,
        FIRST_SLICE_ACTION_IDS.freeDutyAction,
      ],
      factId: FIRST_SLICE_FACT_IDS.playerDutyText,
    },
    {
      actions: [
        FIRST_SLICE_ACTION_IDS.quietCalmByHand,
        FIRST_SLICE_ACTION_IDS.quietSplitFollowers,
        FIRST_SLICE_ACTION_IDS.perimeterLeadRestlessHorse,
        FIRST_SLICE_ACTION_IDS.perimeterCheckTrail,
        FIRST_SLICE_ACTION_IDS.holdStopCuriousServant,
        FIRST_SLICE_ACTION_IDS.holdRepositionSilently,
        FIRST_SLICE_ACTION_IDS.freeIncidentAction,
      ],
      factId: FIRST_SLICE_FACT_IDS.playerIncidentText,
    },
  ];
  const group = groups.find(({ actions }) => actions.includes(actionId as never));
  const value = group === undefined ? undefined : state.confirmedFacts[group.factId];
  return typeof value === 'string' ? value : null;
}

function hasFact(state: GameState, factId: string): boolean {
  return Object.prototype.hasOwnProperty.call(state.confirmedFacts, factId);
}

function jsonEquals(left: JsonValue, right: JsonValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function conditionMatches(state: GameState, condition: ContentFactCondition): boolean {
  if (condition.kind === 'fact_absent') return !hasFact(state, condition.factId);
  if (condition.kind === 'fact_present') return hasFact(state, condition.factId);
  const value = state.confirmedFacts[condition.factId];
  return value !== undefined && jsonEquals(value, condition.value);
}

export function eligibleFirstSlicePhases(state: GameState): readonly ContentPresentationPhase[] {
  return FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.filter(
    (phase) =>
      phase.sceneId === state.sceneId &&
      phase.conditions.every((condition) => conditionMatches(state, condition)),
  );
}

function selectPhase(state: GameState, spreadId?: ContentSpreadId): ContentPresentationPhase {
  const phases = eligibleFirstSlicePhases(state);
  if (phases.length === 0) {
    throw new Error(`No presentation spread is available for ${state.sceneId}`);
  }
  if (spreadId === undefined) return phases[0]!;
  return phases.find((phase) => phase.spreadId === spreadId) ?? phases[0]!;
}

export function firstSpreadIdForState(state: GameState): ContentSpreadId {
  return selectPhase(state).spreadId;
}

function playerKnows(state: GameState, factId: string): boolean {
  return state.knowledge.some(
    (record) => record.knower.kind === 'player' && record.factId === factId,
  );
}

function selectorSourceAvailable(state: GameState, selector: ContentVariantSelector): boolean {
  if (!hasFact(state, selector.factId)) return false;
  return selector.source === 'confirmed_fact' || playerKnows(state, selector.factId);
}

function selectVariants(state: GameState, phase: ContentPresentationPhase): ContentVariantId[] {
  const selected = [...phase.variantIds];
  for (const selector of phase.variantSelectors) {
    if (!selectorSourceAvailable(state, selector)) {
      if (selector.required) {
        throw new Error(`Presentation requires a confirmed value before it can be shown`);
      }
      continue;
    }
    const value = state.confirmedFacts[selector.factId]!;
    const match = selector.selections.find((selection) => jsonEquals(selection.value, value));
    if (match === undefined) throw new Error('No presentation variant matches the current result');
    selected.push(match.variantId);
  }
  if (new Set(selected).size !== selected.length) {
    throw new Error('The current presentation selected a duplicate variant');
  }
  return selected;
}

function runtimeLines(lineIds: readonly ContentLineId[]): FirstSliceRuntimeLine[] {
  const lineMap = new Map(FIRST_VERTICAL_SLICE_CONTENT.lines.map((line) => [line.lineId, line]));
  const speakerMap = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.speakers.map((speaker) => [speaker.speakerId, speaker]),
  );
  return lineIds.map((lineId) => {
    const line = lineMap.get(lineId);
    if (line === undefined) throw new Error(`Unknown runtime line ${lineId}`);
    return {
      ...line,
      speakerName:
        line.speakerId === null ? null : (speakerMap.get(line.speakerId)?.displayName ?? null),
    };
  });
}

function roleLabel(state: GameState): string | null {
  if (state.playerState.roleId === null) return null;
  const display = FIRST_VERTICAL_SLICE_CONTENT.playerContext.roleDisplays.find(
    (candidate) => candidate.roleId === state.playerState.roleId,
  );
  if (display === undefined) throw new Error('The current player role has no safe display');
  return display.label;
}

function activeDuties(state: GameState): FirstSliceRuntimeView['activeDuties'] {
  const displays = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.playerContext.dutyDisplays.map((display) => [
      display.dutyId,
      display,
    ]),
  );
  return state.playerState.dutyIds.flatMap((dutyId) => {
    const display = displays.get(dutyId);
    return display === undefined ? [] : [{ label: display.label, summary: display.summary }];
  });
}

function openMatters(state: GameState): FirstSliceRuntimeView['openMatters'] {
  const displays = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.playerContext.matterDisplays.map((display) => [
      display.matterId,
      display,
    ]),
  );
  return state.openMatters.flatMap((matter) => {
    const display = displays.get(matter.matterId);
    return display === undefined ? [] : [{ label: display.label, summary: display.summary }];
  });
}

function recapLines(state: GameState): FirstSliceRuntimeLine[] {
  const recap = FIRST_VERTICAL_SLICE_CONTENT.playerContext.recap;
  if (!hasFact(state, recap.availableWhenFactId)) return [];
  if (!playerKnows(state, recap.availableWhenFactId)) {
    throw new Error('The player recap is not supported by player knowledge');
  }
  const ids: ContentLineId[] = [...recap.leadingLineIds];
  for (const selector of recap.selectors) {
    if (!playerKnows(state, selector.factId)) {
      ids.push(...selector.absentLineIds);
      continue;
    }
    const value = state.confirmedFacts[selector.factId];
    const match = selector.selections.find(
      (selection) => value !== undefined && jsonEquals(selection.value, value),
    );
    if (match === undefined) throw new Error('The player recap cannot describe the current value');
    ids.push(...match.lineIds);
  }
  ids.push(...recap.trailingLineIds);
  if (new Set(ids).size !== ids.length) throw new Error('The player recap repeated a line');
  return runtimeLines(ids);
}

function historyEntries(state: GameState): FirstSliceRuntimeView['historyEntries'] {
  return FIRST_VERTICAL_SLICE_CONTENT.playerContext.historyEntries
    .filter((entry) => playerKnows(state, entry.unlockedByFactId))
    .map(({ historyEntryId, title, recordedText, playerMarginText }) => ({
      historyEntryId,
      title,
      recordedText,
      playerMarginText,
    }));
}

function runtimePage(phase: ContentPresentationPhase): FirstSliceRuntimeView['page'] {
  const character = phase.page.character;
  const speaker =
    character === null
      ? null
      : FIRST_VERTICAL_SLICE_CONTENT.speakers.find(
          (candidate) => candidate.speakerId === character.speakerId,
        );
  if (character !== null && speaker === undefined) {
    throw new Error('The current character has no safe display');
  }
  return {
    continuityId: phase.page.continuityId,
    transition: phase.page.transition,
    template: phase.page.template,
    progressLabel: phase.page.progressLabel,
    media:
      phase.page.media === null
        ? null
        : {
            ...phase.page.media,
            status: phase.page.media.assetId === null ? 'placeholder' : 'ready',
          },
    objective: phase.page.objective,
    character:
      character === null || speaker === null || speaker === undefined
        ? null
        : {
            displayName: speaker.displayName,
            surfaceIdentity: character.surfaceIdentity,
            presenceText: character.presenceText,
            observableReaction: character.observableReaction,
            relationshipText: character.relationshipText,
            rememberedItems: character.knownItems,
          },
  };
}

function previewCommandId(state: GameState, index: number): CommandId {
  let suffix = index;
  while (true) {
    const candidate = stableId.command(`command.runtime-preview.${state.sequence}.${suffix}`);
    if (!state.processedCommandIds.includes(candidate)) return candidate;
    suffix += 1;
  }
}

export function buildGameActionForOption(
  option: FirstSliceRuntimeOption | ContentChoiceOption,
  clientActionId: unknown,
): GameAction {
  if (option.selectionId !== null) {
    return parseGameAction({
      type: 'confirm_intent',
      clientActionId,
      actionId: option.actionId,
      intentId: option.selectionId,
    });
  }
  return parseGameAction({ type: 'choose', clientActionId, actionId: option.actionId });
}

export function buildGameActionForFreeText(
  option: FirstSliceRuntimeOption | ContentChoiceOption,
  clientActionId: unknown,
  playerText: string,
): GameAction {
  return parseGameAction({
    type: 'submit_free_text',
    clientActionId,
    actionId: option.actionId,
    playerText: playerText.trim(),
  });
}

export function projectFirstSliceInteractionOptions(
  state: GameState,
  phase: ContentPresentationPhase,
): FirstSliceRuntimeOption[] {
  const choiceMap = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.choiceSets.map((choiceSet) => [choiceSet.choiceSetId, choiceSet]),
  );
  const candidateIds = new Set(phase.interactionWindow.candidateIds);
  return phase.choiceSetIds
    .flatMap((choiceSetId) => choiceMap.get(choiceSetId)?.options ?? [])
    .filter((option) => candidateIds.has(option.candidateId))
    .filter((option, index) => {
      const commandId = previewCommandId(state, index);
      const preview =
        phase.interactionWindow.freeText && option.kind !== 'continue'
          ? buildGameActionForFreeText(option, commandId, '此刻的自由介入')
          : buildGameActionForOption(option, commandId);
      const decision = decideFirstSliceAction(state, preview);
      return decision.accepted && decision.events.length > 0;
    })
    .map(({ candidateId, actionId, kind, selectionId, label, summary }) => ({
      candidateId,
      actionId,
      kind,
      selectionId,
      label,
      summary,
      confirmationText: summary ?? label,
      suggested: phase.interactionWindow.suggestedCandidateIds.includes(candidateId),
      fallback: phase.interactionWindow.fallbackCandidateId === candidateId,
    }));
}

function orderedLines(state: GameState, phase: ContentPresentationPhase): ContentLineId[] {
  const ordered = [...phase.lineIds];
  const active = new Set<ContentLineId>(ordered);
  const variantMap = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.variants.map((variant) => [variant.variantId, variant]),
  );
  for (const variantId of selectVariants(state, phase)) {
    const variant = variantMap.get(variantId);
    if (variant === undefined) throw new Error(`Unknown runtime variant ${variantId}`);
    for (const lineId of variant.lineIds) {
      if (active.has(lineId)) throw new Error('The current page repeated a line');
      active.add(lineId);
      ordered.push(lineId);
    }
  }
  return ordered;
}

function completionFor(
  state: GameState,
  canNext: boolean,
  options: readonly FirstSliceRuntimeOption[],
): FirstSliceRuntimeView['completion'] {
  if (state.sceneId === FIRST_SLICE_SCENE_IDS.departureEcho) {
    if (
      state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe] === true &&
      options.length === 0
    )
      return 'third_visit_complete';
    throw new Error('The third-visit ending is incomplete');
  }
  if (options.length === 0 && !canNext) {
    throw new Error(`The current scene has no available interaction or readable next page`);
  }
  return null;
}

function interactionFor(
  phase: ContentPresentationPhase,
  options: readonly FirstSliceRuntimeOption[],
): FirstSliceRuntimeView['interaction'] {
  const speakerId = phase.interactionWindow.audibleSpeakerIds[0];
  const speaker =
    speakerId === undefined
      ? undefined
      : FIRST_VERTICAL_SLICE_CONTENT.speakers.find((entry) => entry.speakerId === speakerId);
  const freeTextAvailable =
    phase.interactionWindow.freeText &&
    options.some((option) => option.fallback && option.kind !== 'continue');
  const naturalModes = [
    phase.interactionWindow.modes.includes('ask') ? '想问的话' : null,
    phase.interactionWindow.modes.includes('speak') ? '想说的话' : null,
    phase.interactionWindow.modes.includes('act') ? '准备采取的行动' : null,
    phase.interactionWindow.modes.includes('observe') ? '想仔细观察的地方' : null,
  ].filter((mode): mode is string => mode !== null);
  return {
    modes: phase.interactionWindow.modes,
    participation: phase.interactionWindow.participation,
    freeText: freeTextAvailable
      ? {
          maxLength: MAX_AI_PLAYER_TEXT_LENGTH,
          prompt: `直接写下${naturalModes.join('、')}。原话会进入现场，人物和后续变化会接着它回应。`,
        }
      : null,
    respondingCharacterName: speaker?.displayName ?? null,
    idle:
      phase.interactionWindow.idle === null
        ? null
        : {
            delayMs: phase.interactionWindow.idle.delayMs,
            fallbackText: phase.interactionWindow.idle.fallbackText,
            observableReaction: phase.interactionWindow.idle.observableReaction,
          },
  };
}

export function projectFirstSliceView(
  input: GameState,
  spreadId?: ContentSpreadId,
): FirstSliceRuntimeView {
  const state = parseGameState(input);
  const scene = FIRST_VERTICAL_SLICE_CONTENT.scenes.find(
    (candidate) => candidate.sceneId === state.sceneId,
  );
  if (scene === undefined || scene.actId !== state.actId) {
    throw new Error('The current first-slice scene is not declared by this content');
  }
  const phases = eligibleFirstSlicePhases(state);
  const phase = selectPhase(state, spreadId);
  const index = phases.findIndex((candidate) => candidate.spreadId === phase.spreadId);
  const orderedLineIds = orderedLines(state, phase);
  const activeLineIds = new Set(orderedLineIds);
  const interactionOptions = projectFirstSliceInteractionOptions(state, phase);
  const options = phase.interactionWindow.freeText
    ? interactionOptions.filter((option) => option.kind === 'continue')
    : interactionOptions;
  const lastActionId = state.consumedActionIds.at(-1);
  const savedPlayerText =
    lastActionId === undefined ? null : savedPlayerTextForAction(state, lastActionId);
  const recentFeedbackLines =
    lastActionId === undefined
      ? []
      : optionFeedbackLines(lastActionId)
          .filter((line) => !activeLineIds.has(line.lineId))
          .map((line) =>
            line.speakerId === 'player' && savedPlayerText !== null
              ? { ...line, text: savedPlayerText }
              : line,
          );
  const canNext = index < phases.length - 1;
  const leftFolio = physicalFolioStart(phase);
  return {
    actId: state.actId,
    sceneId: state.sceneId,
    sceneTitle: scene.title,
    sequence: state.sequence,
    chapterSummary: FIRST_SLICE_CHAPTER_SUMMARY,
    pagination: {
      spreadId: phase.spreadId,
      index,
      count: phases.length,
      leftFolio,
      rightFolio: leftFolio + 1,
      canPrevious: index > 0,
      canNext,
    },
    page: runtimePage(phase),
    roleLabel: roleLabel(state),
    activeDuties: activeDuties(state),
    openMatters: openMatters(state),
    recapLines: recapLines(state),
    historyEntries: historyEntries(state),
    playerTurns: playerTurns(state),
    interaction: interactionFor(phase, interactionOptions),
    completion: completionFor(state, canNext, interactionOptions),
    recentFeedbackLines,
    lines: runtimeLines(orderedLineIds),
    options,
  };
}

export function optionFeedbackLines(actionId: string): FirstSliceRuntimeLine[] {
  const option = FIRST_VERTICAL_SLICE_CONTENT.choiceSets
    .flatMap((choiceSet) => choiceSet.options)
    .find((candidate) => candidate.actionId === actionId);
  if (option === undefined) throw new Error(`No content option declares ${actionId}`);
  return runtimeLines(option.lineIds);
}
