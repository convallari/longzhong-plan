import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import type { DomainDecision, GameAction, GameState } from '../../packages/contracts/src/index';
import { parseGameAction } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';

export type Act4EntryFixtureId = 'f0' | 'f1' | 'f2' | 'f3-candidate' | 'repair' | 'keep-claim';

type ActionInput = Record<string, unknown>;

const COMMON_START = [
  { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptDelivery },
  { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.selectLocalConditions },
] as const;

const ENCOUNTER_GROUNDED = [
  {
    type: 'confirm_intent',
    actionId: FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
    intentId: 'intent.answer.grounded-observation',
  },
  {
    type: 'confirm_intent',
    actionId: FIRST_SLICE_ACTION_IDS.followupProvideEvidence,
    intentId: 'intent.followup.provide-evidence',
  },
] as const;

function fixtureSteps(fixtureId: Act4EntryFixtureId): readonly ActionInput[] {
  if (fixtureId === 'f0') {
    return [
      ...COMMON_START,
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.leaveWithServant },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromReceipt },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportReceiptOnly },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromCheckpoint },
    ];
  }

  const encounterStart = [
    ...COMMON_START,
    { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.verifyReceipt },
  ];
  if (fixtureId === 'f1') {
    return [
      ...encounterStart,
      {
        type: 'confirm_intent',
        actionId: FIRST_SLICE_ACTION_IDS.answerVirtueAffirmation,
        intentId: 'intent.answer.virtue-affirmation',
      },
      {
        type: 'confirm_intent',
        actionId: FIRST_SLICE_ACTION_IDS.followupCloseRespectfully,
        intentId: 'intent.followup.close-respectfully',
      },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportReceiptOnly },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromCheckpoint },
    ];
  }

  const grounded = [...encounterStart, ...ENCOUNTER_GROUNDED];
  if (fixtureId === 'f2') {
    return [
      ...grounded,
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportReceiptOnly },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromCheckpoint },
    ];
  }
  if (fixtureId === 'f3-candidate') {
    return [
      ...grounded,
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportAccuratePrivate },
      { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromCheckpoint },
    ];
  }

  return [
    ...grounded,
    { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.reportInflated },
    {
      type: 'choose',
      actionId:
        fixtureId === 'repair'
          ? FIRST_SLICE_ACTION_IDS.correctInflatedReport
          : FIRST_SLICE_ACTION_IDS.keepInflatedClaim,
    },
    { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.continueFromCheckpoint },
  ];
}

export function action(input: ActionInput, commandId: string): GameAction {
  return parseGameAction({ ...input, clientActionId: commandId });
}

export function applyAccepted(state: GameState, nextAction: GameAction): DomainDecision {
  const decision = decideFirstSliceAction(state, nextAction);
  if (!decision.accepted) {
    throw new Error(`Fixture action was rejected: ${nextAction.type}`);
  }
  return decision;
}

export function buildAct4EntryFixture(fixtureId: Act4EntryFixtureId): GameState {
  let state = createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION);
  fixtureSteps(fixtureId).forEach((input, index) => {
    const nextAction = action(input, `command.fixture.${fixtureId}.${index + 1}`);
    state = applyAccepted(state, nextAction).state;
  });
  return state;
}

export function courtyardAction(commandId: string, actionId: string): GameAction {
  return action({ type: 'choose', actionId }, commandId);
}
