import { describe, expect, it } from 'vitest';

import { FIRST_VERTICAL_SLICE_CONTENT } from '../../packages/chapter-content/src/index';
import { parseGameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_FACT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
  firstSliceRuleActionIds,
} from '../../packages/game-domain/src/index';
import {
  action,
  applyAccepted,
  buildAct4EntryFixture,
  courtyardAction,
} from './first-slice-domain-fixtures';

describe('first-slice command and action idempotency', () => {
  it('acknowledges an already processed CommandId without producing effects', () => {
    const state = buildAct4EntryFixture('f2');
    const command = courtyardAction(
      'command.idempotency.courtyard.1',
      FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
    );
    const first = applyAccepted(state, command);
    const retry = decideFirstSliceAction(first.state, command);

    expect(retry.accepted).toBe(true);
    expect(retry.state).toBe(first.state);
    expect(retry.events).toEqual([]);
    expect(retry.aiCue).toBeNull();
  });

  it('does not let a reused CommandId execute a different action', () => {
    const state = buildAct4EntryFixture('f2');
    const first = applyAccepted(
      state,
      courtyardAction('command.idempotency.reused.1', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );
    const changedPayload = decideFirstSliceAction(
      first.state,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptSealedScroll },
        'command.idempotency.reused.1',
      ),
    );

    expect(changedPayload.accepted).toBe(true);
    expect(changedPayload.state).toBe(first.state);
    expect(changedPayload.events).toEqual([]);
  });

  it('rejects a consumed ActionId replayed under a new CommandId', () => {
    const state = buildAct4EntryFixture('f2');
    const originalActionId = FIRST_SLICE_ACTION_IDS.reportReceiptOnly;
    const replay = decideFirstSliceAction(
      state,
      action({ type: 'choose', actionId: originalActionId }, 'command.idempotency.action-replay.1'),
    );

    expect(state.consumedActionIds).toContain(originalActionId);
    expect(replay.accepted).toBe(false);
    expect(replay.state).toBe(state);
  });

  it('preserves duplicate-command behavior after a JSON save roundtrip', () => {
    const state = buildAct4EntryFixture('f3-candidate');
    const command = courtyardAction(
      'command.idempotency.reload.1',
      FIRST_SLICE_ACTION_IDS.courtyardGuanyuSupport,
    );
    const first = applyAccepted(state, command);
    const reloaded = parseGameState(JSON.parse(JSON.stringify(first.state)));
    const retry = decideFirstSliceAction(reloaded, command);

    expect(retry.accepted).toBe(true);
    expect(retry.events).toEqual([]);
    expect(retry.state).toBe(reloaded);
  });
});

describe('deterministic events and source references', () => {
  it('produces the same decision from the same state and action', () => {
    const state = buildAct4EntryFixture('f3-candidate');
    const command = courtyardAction(
      'command.determinism.courtyard.1',
      FIRST_SLICE_ACTION_IDS.courtyardDirectDeescalation,
    );

    expect(decideFirstSliceAction(state, command)).toEqual(decideFirstSliceAction(state, command));
  });

  it('links every newly added memory and knowledge record to this decision events', () => {
    const before = buildAct4EntryFixture('f3-candidate');
    const decision = applyAccepted(
      before,
      courtyardAction(
        'command.references.courtyard.1',
        FIRST_SLICE_ACTION_IDS.courtyardHoldPosition,
      ),
    );
    const eventIds = new Set(decision.events.map((event) => event.eventId));
    const newMemories = decision.state.memories.slice(before.memories.length);
    const newKnowledge = decision.state.knowledge.slice(before.knowledge.length);

    expect(newMemories.length).toBeGreaterThan(0);
    expect(newKnowledge.length).toBeGreaterThan(0);
    expect(newMemories.every((memory) => eventIds.has(memory.sourceEventId))).toBe(true);
    expect(newKnowledge.every((record) => eventIds.has(record.sourceEventId))).toBe(true);
    expect(newKnowledge.map((record) => record.factId)).toEqual(
      expect.arrayContaining([
        FIRST_SLICE_FACT_IDS.courtyardReliability,
        FIRST_SLICE_FACT_IDS.courtyardAction,
        FIRST_SLICE_FACT_IDS.identityRevealed,
      ]),
    );
    expect(decision.state.confirmedFacts[FIRST_SLICE_FACT_IDS.courtyardReliability]).toBe(true);
  });

  it('records told authorization separately from witnessed player actions', () => {
    const initial = createFirstSliceInitialState(FIRST_VERTICAL_SLICE_CONTENT.contentVersion);
    const accepted = applyAccepted(
      initial,
      action(
        { type: 'choose', actionId: FIRST_SLICE_ACTION_IDS.acceptDelivery },
        'command.references.authorization',
      ),
    );
    const playerKnowledge = accepted.state.knowledge.filter(
      (record) => record.knower.kind === 'player',
    );

    expect(playerKnowledge).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          factId: FIRST_SLICE_FACT_IDS.deliveryAuthorized,
          source: 'told',
        }),
        expect.objectContaining({
          factId: FIRST_SLICE_FACT_IDS.deliveryBoundaryChoice,
          source: 'witnessed',
        }),
      ]),
    );
  });

  it('covers exactly the content-declared ActionIds', () => {
    const contentActionIds = FIRST_VERTICAL_SLICE_CONTENT.choiceSets
      .flatMap((set) => set.options.map((option) => option.actionId))
      .sort();

    expect([...firstSliceRuleActionIds].sort()).toEqual(contentActionIds);
  });
});
