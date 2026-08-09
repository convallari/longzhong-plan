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
  INTENT_FIXTURES,
  applyAccepted,
  buildIncidentState,
  buildQuestionState,
  choose,
  confirmIntent,
} from './first-slice-domain-fixtures';

describe('third-visit command and action idempotency', () => {
  it('acknowledges an already processed CommandId without producing effects', () => {
    const state = buildIncidentState();
    const command = choose(FIRST_SLICE_ACTION_IDS.quietCalmByHand, 'command.idempotency.duty');
    const first = applyAccepted(state, command);
    const retry = decideFirstSliceAction(first.state, command);

    expect(retry.accepted).toBe(true);
    expect(retry.state).toBe(first.state);
    expect(retry.events).toEqual([]);
    expect(retry.aiCue).toBeNull();
  });

  it('does not execute a changed payload under a reused CommandId', () => {
    const state = buildIncidentState();
    const first = applyAccepted(
      state,
      choose(FIRST_SLICE_ACTION_IDS.quietCalmByHand, 'command.idempotency.reused'),
    );
    const changed = decideFirstSliceAction(
      first.state,
      choose(FIRST_SLICE_ACTION_IDS.quietSplitFollowers, 'command.idempotency.reused'),
    );

    expect(changed.accepted).toBe(true);
    expect(changed.state).toBe(first.state);
    expect(changed.events).toEqual([]);
  });

  it('rejects a consumed ActionId replayed under a new CommandId', () => {
    const first = applyAccepted(
      buildQuestionState(),
      confirmIntent(INTENT_FIXTURES.order, 'command.idempotency.intent.first'),
    );
    const replay = decideFirstSliceAction(
      first.state,
      confirmIntent(INTENT_FIXTURES.order, 'command.idempotency.intent.replay'),
    );

    expect(replay.accepted).toBe(false);
    expect(replay.state).toBe(first.state);
    expect(replay.events).toEqual([]);
  });

  it('preserves duplicate-command behavior after a JSON roundtrip', () => {
    const state = buildIncidentState(INTENT_FIXTURES.reserve, FIRST_SLICE_ACTION_IDS.holdPosition);
    const command = choose(
      FIRST_SLICE_ACTION_IDS.holdRepositionSilently,
      'command.idempotency.reload',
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
  it('produces the same intent decision from the same state and action', () => {
    const state = buildQuestionState();
    const command = confirmIntent(INTENT_FIXTURES.guard, 'command.determinism.intent');

    expect(decideFirstSliceAction(state, command)).toEqual(decideFirstSliceAction(state, command));
  });

  it('links every new Zhang Fei memory and knowledge record to the emitted event', () => {
    const before = buildQuestionState();
    const decision = applyAccepted(
      before,
      confirmIntent(INTENT_FIXTURES.guard, 'command.references.intent'),
    );
    const eventIds = new Set(decision.events.map((event) => event.eventId));
    const newMemories = decision.state.memories.slice(before.memories.length);
    const newKnowledge = decision.state.knowledge.slice(before.knowledge.length);

    expect(newMemories).toHaveLength(1);
    expect(newMemories[0]?.characterId).toBe('zhang-fei');
    expect(newMemories.every((memory) => eventIds.has(memory.sourceEventId))).toBe(true);
    expect(newKnowledge.every((record) => eventIds.has(record.sourceEventId))).toBe(true);
    expect(decision.aiCue).toEqual({
      speakerId: 'zhang-fei',
      intentId: INTENT_FIXTURES.guard.intentId,
      visibleFactIds: [
        FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
        FIRST_SLICE_FACT_IDS.noFire,
        FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
      ],
    });
  });

  it('covers exactly the content-declared ActionIds', () => {
    const contentActionIds = FIRST_VERTICAL_SLICE_CONTENT.choiceSets
      .flatMap((set) => set.options.map((option) => option.actionId))
      .sort();

    expect([...firstSliceRuleActionIds].sort()).toEqual(contentActionIds);
  });

  it('starts from the content version used by the bundle', () => {
    expect(
      createFirstSliceInitialState(FIRST_VERTICAL_SLICE_CONTENT.contentVersion).contentVersion,
    ).toBe(FIRST_VERTICAL_SLICE_CONTENT.contentVersion);
  });
});
