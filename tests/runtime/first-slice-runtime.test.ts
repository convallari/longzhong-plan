import { describe, expect, it, vi } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import type { Clock, SaveEnvelope, SavePort } from '../../packages/contracts/src/index';
import { parseSaveEnvelope, stableId } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_INTENT_IDS,
  FIRST_SLICE_SCENE_IDS,
} from '../../packages/game-domain/src/index';
import {
  MemoryPresentationCursorPort,
  MemorySavePort,
  buildGameActionForOption,
  createFirstSliceRuntime,
} from '../../packages/game-runtime/src/index';

class SequenceClock implements Clock {
  private nextValue = 1_786_000_000_000;
  nowMs(): number {
    return this.nextValue++;
  }
}

class DelegatingSavePort implements SavePort {
  readonly memory = new MemorySavePort();
  failWrites = false;
  writeGate: Promise<void> | null = null;
  listSlots = () => this.memory.listSlots();
  read = (slotId: Parameters<SavePort['read']>[0]) => this.memory.read(slotId);
  delete = (slotId: Parameters<SavePort['delete']>[0]) => this.memory.delete(slotId);

  async write(save: SaveEnvelope): Promise<void> {
    if (this.writeGate !== null) await this.writeGate;
    if (this.failWrites) throw new Error('disk unavailable');
    await this.memory.write(save);
  }
}

const slotId = stableId.saveSlot('slot.first-slice-runtime');
const choose = (clientActionId: string, actionId: string) => ({
  type: 'choose',
  clientActionId,
  actionId,
});
const confirm = (clientActionId: string, actionId: string, intentId: string) => ({
  type: 'confirm_intent',
  clientActionId,
  actionId,
  intentId,
});

async function reachQuestion(runtime: ReturnType<typeof createFirstSliceRuntime>, prefix: string) {
  await runtime.dispatch(choose(`${prefix}.awaken`, FIRST_SLICE_ACTION_IDS.awakenIntoHistory));
  await runtime.dispatch(
    choose(`${prefix}.reach-cottage`, FIRST_SLICE_ACTION_IDS.continueToOuterOrder),
  );
  return runtime.dispatch(
    choose(`${prefix}.accept-order`, FIRST_SLICE_ACTION_IDS.acceptOuterOrder),
  );
}

async function reachAwakening(runtime: ReturnType<typeof createFirstSliceRuntime>, prefix: string) {
  await reachQuestion(runtime, prefix);
  await runtime.dispatch(
    confirm(
      `${prefix}.respond`,
      FIRST_SLICE_ACTION_IDS.confirmOrder,
      FIRST_SLICE_INTENT_IDS.restateLordOrder,
    ),
  );
  await runtime.dispatch(
    choose(`${prefix}.select-duty`, FIRST_SLICE_ACTION_IDS.keepFollowersQuiet),
  );
  return runtime.dispatch(choose(`${prefix}.resolve`, FIRST_SLICE_ACTION_IDS.quietCalmByHand));
}

describe('third-visit offline runtime', () => {
  it('creates a v2 save with a player-safe draft-004 opening view', async () => {
    const savePort = new MemorySavePort();
    const write = vi.spyOn(savePort, 'write');
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    const view = await runtime.startNew(slotId);

    expect(write).toHaveBeenCalledTimes(1);
    expect(await savePort.read(slotId)).toMatchObject({
      contractVersion: 2,
      contentVersion: FIRST_SLICE_CONTENT_VERSION,
      state: { schemaVersion: 2, sceneId: view.sceneId, sequence: 0 },
    });
    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.memoryAwakening);
    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.awakenIntoHistory,
    ]);
    expect(view.roleLabel).toBe('没有留名的刘备亲卫');
    expect(view.interaction.freeText).toBeNull();
    expect(view).not.toHaveProperty('state');
    expect(JSON.stringify(view)).not.toMatch(/variant\.|fact\.|interaction-window/);
  });

  it('builds a one-click confirm action for a fixed expression', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    await runtime.startNew(slotId);
    const question = await reachQuestion(runtime, 'command.runtime.fixed');
    const option = runtime
      .currentInteractionOptions()
      .find((candidate) => candidate.actionId === FIRST_SLICE_ACTION_IDS.confirmOrder)!;

    expect(question.view.interaction).toMatchObject({
      participation: 'required',
      freeText: { maxLength: 280 },
      respondingCharacterName: '张飞',
    });
    expect(buildGameActionForOption(option, 'command.runtime.fixed.respond')).toEqual({
      type: 'confirm_intent',
      clientActionId: 'command.runtime.fixed.respond',
      actionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
      intentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
    });
  });

  it('lists safe summaries and invalidates the current view after deletion', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    const view = await runtime.startNew(slotId);
    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ status: 'ready', slotId, sceneId: view.sceneId, sequence: 0 }),
    ]);
    await runtime.deleteSlot(slotId);
    expect(await runtime.listSlots()).toEqual([]);
    expect(() => runtime.snapshot()).toThrow(/has not loaded/);
  });
});

describe('third-visit save transaction and idempotency', () => {
  it('publishes a transition only after persistence succeeds and permits exact retry', async () => {
    const savePort = new DelegatingSavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    savePort.failWrites = true;
    const command = choose('command.runtime.write-fail', FIRST_SLICE_ACTION_IDS.awakenIntoHistory);

    await expect(runtime.dispatch(command)).rejects.toThrow('disk unavailable');
    expect(runtime.snapshot().sequence).toBe(0);
    savePort.failWrites = false;
    expect((await runtime.dispatch(command)).view.sequence).toBe(1);
  });

  it('does not rewrite the save for duplicate, replayed, rejected, or malformed actions', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const write = vi.spyOn(savePort, 'write');
    const command = choose('command.runtime.duplicate', FIRST_SLICE_ACTION_IDS.awakenIntoHistory);

    expect((await runtime.dispatch(command)).status).toBe('applied');
    expect((await runtime.dispatch(command)).status).toBe('already_applied');
    expect(
      (
        await runtime.dispatch(
          choose('command.runtime.replay', FIRST_SLICE_ACTION_IDS.awakenIntoHistory),
        )
      ).status,
    ).toBe('rejected');
    expect(
      (
        await runtime.dispatch(
          choose('command.runtime.invalid-scene', FIRST_SLICE_ACTION_IDS.continueToDeparture),
        )
      ).status,
    ).toBe('rejected');
    await expect(
      runtime.dispatch({ ...command, clientActionId: 'command.runtime.bad', hidden: true }),
    ).rejects.toThrow(/unknown fields/);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('serializes concurrent dispatch calls in invocation order', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    await runtime.startNew(slotId);
    const first = runtime.dispatch(
      choose('command.runtime.concurrent.1', FIRST_SLICE_ACTION_IDS.awakenIntoHistory),
    );
    const second = runtime.dispatch(
      choose('command.runtime.concurrent.2', FIRST_SLICE_ACTION_IDS.observeLongzhongRoad),
    );
    const [, result] = await Promise.all([first, second]);
    expect(result.status).toBe('applied');
    expect(result.view.sequence).toBe(2);
    expect(result.view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.thirdVisitApproach);
  });
});

describe('third-visit reload and reading cursor', () => {
  it('restores the current spread without moving domain time backwards', async () => {
    const savePort = new MemorySavePort();
    const cursorPort = new MemoryPresentationCursorPort();
    const runtime = createFirstSliceRuntime({ savePort, cursorPort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    await reachAwakening(runtime, 'command.runtime.cursor');
    await runtime.dispatch(
      choose('command.runtime.cursor.counsel', FIRST_SLICE_ACTION_IDS.continueToAwakening),
    );
    const secondSpread = await runtime.turnPage('next');

    const restored = await createFirstSliceRuntime({
      savePort,
      cursorPort,
      clock: new SequenceClock(),
    }).load(slotId);
    expect(restored.pagination.spreadId).toBe(secondSpread.pagination.spreadId);
    expect(restored.sequence).toBe(secondSpread.sequence);
    expect((await runtime.turnPage('previous')).sequence).toBe(secondSpread.sequence);
  });

  it('reloads an intermediate result and the deterministic completion', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const awakening = await reachAwakening(runtime, 'command.runtime.restore');
    const restoredRuntime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    expect((await restoredRuntime.load(slotId)).sceneId).toBe(
      FIRST_SLICE_SCENE_IDS.kongmingAwakens,
    );
    await restoredRuntime.dispatch(
      choose('command.runtime.restore.counsel', FIRST_SLICE_ACTION_IDS.continueToAwakening),
    );
    await restoredRuntime.turnPage('next');
    const completion = await restoredRuntime.dispatch(
      choose('command.runtime.restore.departure', FIRST_SLICE_ACTION_IDS.continueToDeparture),
    );

    expect(awakening.view.recentFeedbackLines.length).toBeGreaterThan(0);
    expect(completion.view.completion).toBe('third_visit_complete');
    expect(
      (await createFirstSliceRuntime({ savePort, clock: new SequenceClock() }).load(slotId))
        .completion,
    ).toBe('third_visit_complete');
  });
});

describe('third-visit compatibility and adapter isolation', () => {
  it('rejects old content as an unavailable record instead of fabricating draft-004 choices', async () => {
    const base = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort: base, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const current = (await base.read(slotId))!;
    const incompatible = parseSaveEnvelope({
      ...current,
      contentVersion: 'draft-003',
      state: { ...current.state, contentVersion: 'draft-003' },
    });
    const lyingPort: SavePort = {
      listSlots: () => Promise.resolve([slotId]),
      read: () => Promise.resolve(incompatible),
      write: () => Promise.resolve(),
      delete: () => Promise.resolve(),
    };
    const incompatibleRuntime = createFirstSliceRuntime({
      savePort: lyingPort,
      clock: new SequenceClock(),
    });
    expect(await incompatibleRuntime.listSlots()).toEqual([
      { status: 'unavailable', slotId, reason: 'incompatible' },
    ]);
    await expect(incompatibleRuntime.load(slotId)).rejects.toThrow(FIRST_SLICE_CONTENT_VERSION);
  });

  it('clones memory saves and supports deterministic listing and deletion', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const firstRead = (await savePort.read(slotId))!;
    (firstRead.state.confirmedFacts as Record<string, unknown>)['fact.test.mutation'] = true;
    expect((await savePort.read(slotId))?.state.confirmedFacts).not.toHaveProperty(
      'fact.test.mutation',
    );
    const earlierSlot = stableId.saveSlot('slot.aaa-first-slice');
    await savePort.write(parseSaveEnvelope({ ...firstRead, slotId: earlierSlot }));
    expect(await savePort.listSlots()).toEqual([earlierSlot, slotId]);
    await savePort.delete(earlierSlot);
    expect(await savePort.read(earlierSlot)).toBeNull();
  });
});
