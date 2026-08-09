import {
  FIRST_VERTICAL_SLICE_CONTENT,
  type ContentChoiceOption,
  type ContentFactCondition,
  type ContentLineId,
  type ContentPresentationPhase,
  type ContentVariantSelector,
  type ContentVariantId,
} from '@longzhong/chapter-content';
import {
  parseGameAction,
  parseGameState,
  stableId,
  MAX_AI_PLAYER_TEXT_LENGTH,
  type CommandId,
  type GameAction,
  type GameState,
  type JsonValue,
} from '@longzhong/contracts';
import {
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_SCENE_IDS,
  decideFirstSliceAction,
} from '@longzhong/game-domain';

import type {
  FirstSliceRuntimeLine,
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
} from './types';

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

function selectPhase(state: GameState): ContentPresentationPhase {
  const matches = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.filter(
    (phase) =>
      phase.sceneId === state.sceneId &&
      phase.conditions.every((condition) => conditionMatches(state, condition)),
  );
  if (matches.length !== 1) {
    throw new Error(
      `Expected exactly one presentation phase for ${state.sceneId}; received ${matches.length}`,
    );
  }
  return matches[0]!;
}

function selectVariants(state: GameState, phase: ContentPresentationPhase): ContentVariantId[] {
  const selected = [...phase.variantIds];
  for (const selector of phase.variantSelectors) {
    const sourceAvailable = selectorSourceAvailable(state, selector);
    if (!sourceAvailable) {
      if (selector.required) {
        throw new Error(
          `Presentation phase ${phase.phaseId} requires ${selector.source} ${selector.factId}`,
        );
      }
      continue;
    }
    const value = state.confirmedFacts[selector.factId]!;
    const match = selector.selections.find((selection) => jsonEquals(selection.value, value));
    if (match === undefined) {
      throw new Error(`No presentation variant maps ${selector.factId}=${JSON.stringify(value)}`);
    }
    selected.push(match.variantId);
  }
  if (new Set(selected).size !== selected.length) {
    throw new Error(`Presentation phase ${phase.phaseId} selected a duplicate variant`);
  }
  return selected;
}

function selectorSourceAvailable(state: GameState, selector: ContentVariantSelector): boolean {
  if (!hasFact(state, selector.factId)) return false;
  if (selector.source === 'confirmed_fact') return true;
  return playerKnows(state, selector.factId);
}

function playerKnows(state: GameState, factId: string): boolean {
  return state.knowledge.some(
    (record) => record.knower.kind === 'player' && record.factId === factId,
  );
}

function roleLabel(state: GameState): string | null {
  if (state.playerState.roleId === null) return null;
  const display = FIRST_VERTICAL_SLICE_CONTENT.playerContext.roleDisplays.find(
    (candidate) => candidate.roleId === state.playerState.roleId,
  );
  if (display === undefined) {
    throw new Error(`No player-safe role display declares ${state.playerState.roleId}`);
  }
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

function recapLines(state: GameState): FirstSliceRuntimeLine[] {
  const recap = FIRST_VERTICAL_SLICE_CONTENT.playerContext.recap;
  if (!hasFact(state, recap.availableWhenFactId)) return [];
  if (!playerKnows(state, recap.availableWhenFactId)) {
    throw new Error(`Player recap requires player_knowledge ${recap.availableWhenFactId}`);
  }
  const ids: ContentLineId[] = [...recap.leadingLineIds];
  for (const selector of recap.selectors) {
    if (!playerKnows(state, selector.factId)) {
      if (selector.absentLineIds.length > 0) {
        ids.push(...selector.absentLineIds);
        continue;
      }
      throw new Error(`Player recap requires player_knowledge ${selector.factId}`);
    }
    const value = state.confirmedFacts[selector.factId];
    const match = selector.selections.find(
      (selection) => value !== undefined && jsonEquals(selection.value, value),
    );
    if (match === undefined) {
      throw new Error(`No player recap maps ${selector.factId}=${JSON.stringify(value)}`);
    }
    ids.push(...match.lineIds);
  }
  ids.push(...recap.trailingLineIds);
  if (new Set(ids).size !== ids.length) throw new Error('Player recap selected duplicate lines');
  return runtimeLines(ids);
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

function runtimePage(phase: ContentPresentationPhase): FirstSliceRuntimeView['page'] {
  const character = phase.page.character;
  const speaker =
    character === null
      ? null
      : FIRST_VERTICAL_SLICE_CONTENT.speakers.find(
          (candidate) => candidate.speakerId === character.speakerId,
        );
  if (character !== null && speaker === undefined) {
    throw new Error(`No player-safe speaker display declares ${character.speakerId}`);
  }
  return {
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
      character === null || speaker === undefined || speaker === null
        ? null
        : {
            displayName: speaker.displayName,
            surfaceIdentity: character.surfaceIdentity,
            relationshipText: character.relationshipText,
            knownItems: character.knownItems,
            knowledgeBoundary: character.knowledgeBoundary,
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
  if (option.kind === 'intent') {
    if (option.selectionId === null) throw new TypeError('Intent options require a selectionId');
    return parseGameAction({
      type: 'confirm_intent',
      clientActionId,
      actionId: option.actionId,
      intentId: option.selectionId,
    });
  }
  return parseGameAction({ type: 'choose', clientActionId, actionId: option.actionId });
}

function runtimeOptions(
  state: GameState,
  phase: ContentPresentationPhase,
): FirstSliceRuntimeOption[] {
  const choiceMap = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.choiceSets.map((choiceSet) => [choiceSet.choiceSetId, choiceSet]),
  );
  return phase.choiceSetIds
    .flatMap((choiceSetId) => {
      const choiceSet = choiceMap.get(choiceSetId);
      if (choiceSet === undefined) throw new Error(`Unknown runtime choice set ${choiceSetId}`);
      return choiceSet.options;
    })
    .filter((option, index) => {
      const preview = buildGameActionForOption(option, previewCommandId(state, index));
      const decision = decideFirstSliceAction(state, preview);
      return decision.accepted && decision.events.length > 0;
    })
    .map(({ actionId, kind, selectionId, label, summary }) => ({
      actionId,
      kind,
      selectionId,
      label,
      summary,
    }));
}

function completionFor(
  state: GameState,
  options: readonly FirstSliceRuntimeOption[],
): FirstSliceRuntimeView['completion'] {
  if (options.length > 0) return null;
  if (
    state.sceneId === FIRST_SLICE_SCENE_IDS.departureEcho &&
    state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe] === true
  ) {
    return 'third_visit_complete';
  }
  throw new Error(
    `First-slice scene ${state.sceneId} has no available action or completion; ` +
      `${FIRST_SLICE_FACT_IDS.kongmingAgreedToServe} must be confirmed at departure`,
  );
}

export function projectFirstSliceView(input: GameState): FirstSliceRuntimeView {
  const state = parseGameState(input);
  const scene = FIRST_VERTICAL_SLICE_CONTENT.scenes.find(
    (candidate) => candidate.sceneId === state.sceneId,
  );
  if (scene === undefined) throw new Error(`Unknown first-slice scene ${state.sceneId}`);
  if (scene.actId !== state.actId) {
    throw new Error(`Scene ${state.sceneId} does not belong to act ${state.actId}`);
  }
  const phase = selectPhase(state);
  const variantIds = selectVariants(state, phase);
  const variantMap = new Map(
    FIRST_VERTICAL_SLICE_CONTENT.variants.map((variant) => [variant.variantId, variant]),
  );
  const orderedLineIds: ContentLineId[] = [...phase.lineIds];
  const activeLineIds = new Set<ContentLineId>(orderedLineIds);
  for (const variantId of variantIds) {
    const variant = variantMap.get(variantId);
    if (variant === undefined) throw new Error(`Unknown runtime variant ${variantId}`);
    for (const lineId of variant.lineIds) {
      if (activeLineIds.has(lineId)) {
        throw new Error(`Presentation phase ${phase.phaseId} selected duplicate line ${lineId}`);
      }
      activeLineIds.add(lineId);
      orderedLineIds.push(lineId);
    }
  }

  const options = runtimeOptions(state, phase);
  const completion = completionFor(state, options);
  const lastActionId = state.consumedActionIds.at(-1);
  const recentFeedbackLines =
    lastActionId === undefined
      ? []
      : optionFeedbackLines(lastActionId).filter((line) => !activeLineIds.has(line.lineId));

  return {
    actId: state.actId,
    sceneId: state.sceneId,
    sceneTitle: scene.title,
    sequence: state.sequence,
    page: runtimePage(phase),
    roleLabel: roleLabel(state),
    activeDuties: activeDuties(state),
    recapLines: recapLines(state),
    interaction: completion === null ? 'awaiting_choice' : 'complete',
    completion,
    freeText: FIRST_VERTICAL_SLICE_CONTENT.presentation.freeTextSceneIds.includes(state.sceneId)
      ? {
          maxLength: MAX_AI_PLAYER_TEXT_LENGTH,
          offlineBehavior: 'keep_draft_and_use_fixed_intent',
        }
      : null,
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
