import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import {
  parseGameAction,
  type ActionId,
  type GameAction,
  type GameState,
  type IntentId,
} from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_INTENT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';

function applyAccepted(state: GameState, action: GameAction): GameState {
  const decision = decideFirstSliceAction(state, action);
  if (!decision.accepted || decision.events.length !== 1) {
    throw new Error(`Expected ${'actionId' in action ? action.actionId : action.type} to apply`);
  }
  return decision.state;
}

export function applyChoice(state: GameState, actionId: ActionId, commandId: string): GameState {
  return applyAccepted(
    state,
    parseGameAction({ type: 'choose', clientActionId: commandId, actionId }),
  );
}

export function applyIntent(
  state: GameState,
  actionId: ActionId,
  intentId: IntentId,
  commandId: string,
): GameState {
  return applyAccepted(
    state,
    parseGameAction({
      type: 'confirm_intent',
      clientActionId: commandId,
      actionId,
      intentId,
    }),
  );
}

export function reachApproach(prefix = 'command.runtime.fixture'): GameState {
  return applyChoice(
    createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION),
    FIRST_SLICE_ACTION_IDS.awakenIntoHistory,
    `${prefix}.awaken`,
  );
}

export function reachOuterOrder(prefix = 'command.runtime.fixture'): GameState {
  return applyChoice(
    reachApproach(prefix),
    FIRST_SLICE_ACTION_IDS.continueToOuterOrder,
    `${prefix}.reach-cottage`,
  );
}

export function reachZhangfeiQuestion(prefix = 'command.runtime.fixture'): GameState {
  return applyChoice(
    reachOuterOrder(prefix),
    FIRST_SLICE_ACTION_IDS.acceptOuterOrder,
    `${prefix}.accept-order`,
  );
}

export function reachGateDuty(
  prefix = 'command.runtime.fixture',
  responseActionId: ActionId = FIRST_SLICE_ACTION_IDS.confirmOrder,
  responseIntentId: IntentId = FIRST_SLICE_INTENT_IDS.restateLordOrder,
): GameState {
  return applyIntent(
    reachZhangfeiQuestion(prefix),
    responseActionId,
    responseIntentId,
    `${prefix}.respond`,
  );
}

export function reachIncident(
  prefix = 'command.runtime.fixture',
  responseActionId: ActionId = FIRST_SLICE_ACTION_IDS.confirmOrder,
  responseIntentId: IntentId = FIRST_SLICE_INTENT_IDS.restateLordOrder,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
): GameState {
  return applyChoice(
    reachGateDuty(prefix, responseActionId, responseIntentId),
    dutyActionId,
    `${prefix}.select-duty`,
  );
}

export function reachKongmingAwakens(
  prefix = 'command.runtime.fixture',
  responseActionId: ActionId = FIRST_SLICE_ACTION_IDS.confirmOrder,
  responseIntentId: IntentId = FIRST_SLICE_INTENT_IDS.restateLordOrder,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
  resolutionActionId: ActionId = FIRST_SLICE_ACTION_IDS.quietCalmByHand,
): GameState {
  return applyChoice(
    reachIncident(prefix, responseActionId, responseIntentId, dutyActionId),
    resolutionActionId,
    `${prefix}.resolve-incident`,
  );
}

export function reachPrivateCounsel(
  prefix = 'command.runtime.fixture',
  responseActionId: ActionId = FIRST_SLICE_ACTION_IDS.confirmOrder,
  responseIntentId: IntentId = FIRST_SLICE_INTENT_IDS.restateLordOrder,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
  resolutionActionId: ActionId = FIRST_SLICE_ACTION_IDS.quietCalmByHand,
): GameState {
  return applyChoice(
    reachKongmingAwakens(
      prefix,
      responseActionId,
      responseIntentId,
      dutyActionId,
      resolutionActionId,
    ),
    FIRST_SLICE_ACTION_IDS.continueToAwakening,
    `${prefix}.continue-awakening`,
  );
}

export function reachDepartureEcho(
  prefix = 'command.runtime.fixture',
  responseActionId: ActionId = FIRST_SLICE_ACTION_IDS.confirmOrder,
  responseIntentId: IntentId = FIRST_SLICE_INTENT_IDS.restateLordOrder,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
  resolutionActionId: ActionId = FIRST_SLICE_ACTION_IDS.quietCalmByHand,
): GameState {
  return applyChoice(
    reachPrivateCounsel(
      prefix,
      responseActionId,
      responseIntentId,
      dutyActionId,
      resolutionActionId,
    ),
    FIRST_SLICE_ACTION_IDS.continueToDeparture,
    `${prefix}.continue-departure`,
  );
}
