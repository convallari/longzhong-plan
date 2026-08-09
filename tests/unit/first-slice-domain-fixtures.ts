import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import type {
  ActionId,
  DomainDecision,
  GameAction,
  GameState,
  IntentId,
} from '../../packages/contracts/src/index';
import { parseGameAction } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_INTENT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';

export interface IntentFixture {
  readonly actionId: ActionId;
  readonly intentId: IntentId;
}

export const INTENT_FIXTURES = {
  order: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
    intentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
  },
  guard: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
    intentId: FIRST_SLICE_INTENT_IDS.redirectToGuardDuty,
  },
  reserve: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmReserveJudgment,
    intentId: FIRST_SLICE_INTENT_IDS.reserveJudgment,
  },
  echo: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmEchoImpatience,
    intentId: FIRST_SLICE_INTENT_IDS.echoImpatience,
  },
  silence: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmSilence,
    intentId: FIRST_SLICE_INTENT_IDS.remainSilent,
  },
  future: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    intentId: FIRST_SLICE_INTENT_IDS.claimFutureOrigin,
  },
  ask: {
    actionId: FIRST_SLICE_ACTION_IDS.confirmAskWorthWaiting,
    intentId: FIRST_SLICE_INTENT_IDS.askWorthWaiting,
  },
} as const satisfies Record<string, IntentFixture>;

export function choose(actionId: ActionId, commandId: string): GameAction {
  return parseGameAction({ type: 'choose', clientActionId: commandId, actionId });
}

export function confirmIntent(fixture: IntentFixture, commandId: string): GameAction {
  return parseGameAction({
    type: 'confirm_intent',
    clientActionId: commandId,
    actionId: fixture.actionId,
    intentId: fixture.intentId,
  });
}

export function applyAccepted(state: GameState, nextAction: GameAction): DomainDecision {
  const decision = decideFirstSliceAction(state, nextAction);
  if (!decision.accepted || decision.events.length === 0) {
    throw new Error(`Fixture action was rejected: ${nextAction.type}`);
  }
  return decision;
}

export function buildQuestionState(prefix = 'command.fixture'): GameState {
  let state = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  state = applyAccepted(
    state,
    choose(FIRST_SLICE_ACTION_IDS.awakenIntoHistory, `${prefix}.awaken`),
  ).state;
  state = applyAccepted(
    state,
    choose(FIRST_SLICE_ACTION_IDS.continueToOuterOrder, `${prefix}.approach`),
  ).state;
  return applyAccepted(
    state,
    choose(FIRST_SLICE_ACTION_IDS.acceptOuterOrder, `${prefix}.outer-order`),
  ).state;
}

export function buildGateDutyState(fixture: IntentFixture = INTENT_FIXTURES.order): GameState {
  return applyAccepted(
    buildQuestionState(`command.fixture.${fixture.intentId}`),
    confirmIntent(fixture, `command.fixture.confirm.${fixture.intentId}`),
  ).state;
}

export function buildIncidentState(
  fixture: IntentFixture = INTENT_FIXTURES.order,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
): GameState {
  return applyAccepted(
    buildGateDutyState(fixture),
    choose(dutyActionId, `command.fixture.duty.${dutyActionId}`),
  ).state;
}

export function completeFirstSlice(
  fixture: IntentFixture = INTENT_FIXTURES.order,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
  incidentActionId: ActionId = FIRST_SLICE_ACTION_IDS.quietCalmByHand,
): GameState {
  let state = applyAccepted(
    buildIncidentState(fixture, dutyActionId),
    choose(incidentActionId, `command.fixture.incident.${incidentActionId}`),
  ).state;
  state = applyAccepted(
    state,
    choose(FIRST_SLICE_ACTION_IDS.continueToAwakening, 'command.fixture.awakening'),
  ).state;
  return applyAccepted(
    state,
    choose(FIRST_SLICE_ACTION_IDS.continueToDeparture, 'command.fixture.departure'),
  ).state;
}
