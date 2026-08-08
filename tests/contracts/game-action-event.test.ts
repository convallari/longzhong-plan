import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  MAX_GAME_ACTION_PLAYER_TEXT_LENGTH,
  parseDomainEvent,
  parseGameAction,
  parseGameState,
} from '../../packages/contracts/src/index';
import type { CommandId, DomainEventId } from '../../packages/contracts/src/index';

function validMiniGameResult(): Record<string, unknown> {
  return {
    contractVersion: 1,
    runId: 'run.break-formation.001',
    minigameId: 'minigame.break-formation',
    outcome: 'success',
    score: 82,
    tags: ['timely-signal'],
    completedAtMs: 1_786_000_000_000,
    stats: { mistakes: 1 },
  };
}

function stateWithProcessedCommands(commandIds: readonly string[]): Record<string, unknown> {
  return {
    schemaVersion: 2,
    contentVersion: 'first-slice.001',
    chapterId: 'chapter.longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act3.unnamed-cultivator',
    confirmedFacts: {},
    consumedActionIds: [],
    processedCommandIds: commandIds,
    playerState: { roleId: 'role.liu-bei-personal-guard', dutyIds: [] },
    knowledge: [],
    characterStates: [],
    memories: [],
    openMatters: [],
    sequence: 0,
  };
}

describe('GameAction contract', () => {
  it.each([
    {
      type: 'choose',
      clientActionId: 'command.act3.delivery.001',
      actionId: 'action.act3.delivery.accept',
    },
    {
      type: 'submit_free_text',
      clientActionId: 'command.act3.encounter.001',
      actionId: 'action.act3.encounter.submit-free-text',
      playerText: '我只说亲眼所见。',
    },
    {
      type: 'confirm_intent',
      clientActionId: 'command.act3.encounter.002',
      actionId: 'action.act3.encounter.answer-grounded-observation',
      intentId: 'intent.answer.grounded-observation',
    },
    {
      type: 'complete_minigame',
      clientActionId: 'command.minigame.break-formation.001',
      result: validMiniGameResult(),
    },
  ])('strictly parses $type without changing its command identity', (input) => {
    const action = parseGameAction(input);

    expect(action.type).toBe(input.type);
    expect(action.clientActionId).toBe(input.clientActionId);
    expectTypeOf(action.clientActionId).toEqualTypeOf<CommandId>();
  });

  it('keeps a retried command on the same stable idempotency key', () => {
    const first = parseGameAction({
      type: 'choose',
      clientActionId: 'command.act3.delivery.001',
      actionId: 'action.act3.delivery.accept',
    });
    const retry = parseGameAction({
      type: 'choose',
      clientActionId: 'command.act3.delivery.001',
      actionId: 'action.act3.delivery.accept',
    });
    const state = parseGameState(stateWithProcessedCommands([first.clientActionId]));

    expect(retry.clientActionId).toBe(first.clientActionId);
    expect(state.processedCommandIds).toContain(retry.clientActionId);
  });

  it('rejects duplicate processed command ids in state', () => {
    expect(() =>
      parseGameState(
        stateWithProcessedCommands(['command.act3.delivery.001', 'command.act3.delivery.001']),
      ),
    ).toThrow(/duplicate/);
  });
});

describe('GameAction invalid data', () => {
  it.each([
    {
      type: 'choose',
      clientActionId: 'not a command',
      actionId: 'action.act3.delivery.accept',
    },
    {
      type: 'choose',
      clientActionId: 'command.act3.delivery.001',
      actionId: '按钮显示文本',
    },
    {
      type: 'confirm_intent',
      clientActionId: 'command.act3.encounter.002',
      intentId: 'intent.answer.grounded-observation',
    },
    {
      type: 'confirm_intent',
      clientActionId: 'command.act3.encounter.002',
      actionId: 'action.act3.encounter.answer-grounded-observation',
      intentId: '替主公许诺天下',
    },
    {
      type: 'confirm_intent',
      clientActionId: 'command.act3.encounter.002',
      actionId: 'action.act3.encounter.answer-grounded-observation',
      intentId: 'intent.answer.grounded-observation',
      payload: { factId: 'fact.unchecked' },
    },
    {
      type: 'submit_free_text',
      clientActionId: 'command.act3.encounter.001',
      actionId: 'action.act3.encounter.submit-free-text',
      playerText: '',
    },
    {
      type: 'submit_free_text',
      clientActionId: 'command.act3.encounter.001',
      actionId: 'action.act3.encounter.submit-free-text',
      playerText: '长'.repeat(MAX_GAME_ACTION_PLAYER_TEXT_LENGTH + 1),
    },
    {
      type: 'complete_minigame',
      clientActionId: 'command.minigame.break-formation.001',
      result: { ...validMiniGameResult(), nextSceneId: 'scene.victory' },
    },
    {
      type: 'unknown',
      clientActionId: 'command.act3.delivery.001',
    },
  ])('rejects invalid or authority-carrying action data %#', (input) => {
    expect(() => parseGameAction(input)).toThrow();
  });
});

describe('DomainEvent contract', () => {
  it('parses a stable event identity and JSON-only payload', () => {
    const event = parseDomainEvent({
      eventId: 'event.act3.delivery-authorized.001',
      sequence: 1,
      type: 'delivery-authorized',
      payload: { factId: 'fact.act3.delivery-authorized', authorized: true },
    });

    expect(event.eventId).toBe('event.act3.delivery-authorized.001');
    expect(event.payload).toEqual({
      factId: 'fact.act3.delivery-authorized',
      authorized: true,
    });
    expectTypeOf(event.eventId).toEqualTypeOf<DomainEventId>();
  });

  it.each([
    {
      sequence: 1,
      type: 'delivery-authorized',
      payload: null,
    },
    {
      eventId: '事件一',
      sequence: 1,
      type: 'delivery-authorized',
      payload: null,
    },
    {
      eventId: 'event.act3.delivery-authorized.001',
      sequence: -1,
      type: 'delivery-authorized',
      payload: null,
    },
    {
      eventId: 'event.act3.delivery-authorized.001',
      sequence: 1,
      type: '按钮显示文本',
      payload: null,
    },
    {
      eventId: 'event.act3.delivery-authorized.001',
      sequence: 1,
      type: 'delivery-authorized',
      payload: { score: Number.NaN },
    },
    {
      eventId: 'event.act3.delivery-authorized.001',
      sequence: 1,
      type: 'delivery-authorized',
      payload: null,
      nextSceneId: 'scene.act3.return-report',
    },
  ])('rejects invalid event data %#', (input) => {
    expect(() => parseDomainEvent(input)).toThrow();
  });
});
