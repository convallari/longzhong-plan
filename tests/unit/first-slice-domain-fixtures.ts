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

type ActionInput = Record<string, unknown>;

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
} as const satisfies Record<string, IntentFixture>;

export function action(input: ActionInput, commandId: string): GameAction {
  return parseGameAction({ ...input, clientActionId: commandId });
}

export function choose(actionId: ActionId, commandId: string): GameAction {
  return action({ type: 'choose', actionId }, commandId);
}

export function confirmIntent(fixture: IntentFixture, commandId: string): GameAction {
  return action(
    {
      type: 'confirm_intent',
      actionId: fixture.actionId,
      intentId: fixture.intentId,
    },
    commandId,
  );
}

export function applyAccepted(state: GameState, nextAction: GameAction): DomainDecision {
  const decision = decideFirstSliceAction(state, nextAction);
  if (!decision.accepted || decision.events.length === 0) {
    throw new Error(`Fixture action was rejected or deduplicated: ${nextAction.type}`);
  }
  return decision;
}

export function buildGateWatchState(): GameState {
  const initial = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  return applyAccepted(
    initial,
    choose(FIRST_SLICE_ACTION_IDS.takeGateDuty, 'command.fixture.take-gate-duty'),
  ).state;
}

export function buildGateDutyState(fixture: IntentFixture = INTENT_FIXTURES.order): GameState {
  return applyAccepted(
    buildGateWatchState(),
    confirmIntent(fixture, `command.fixture.confirm.${fixture.intentId}`),
  ).state;
}

export function completeFirstSlice(
  fixture: IntentFixture = INTENT_FIXTURES.order,
  dutyActionId: ActionId = FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
): GameState {
  const afterDuty = applyAccepted(
    buildGateDutyState(fixture),
    choose(dutyActionId, `command.fixture.duty.${dutyActionId}`),
  ).state;
  const afterAwakening = applyAccepted(
    afterDuty,
    choose(FIRST_SLICE_ACTION_IDS.continueToAwakening, 'command.fixture.awakening'),
  ).state;
  return applyAccepted(
    afterAwakening,
    choose(FIRST_SLICE_ACTION_IDS.continueToDeparture, 'command.fixture.departure'),
  ).state;
}
