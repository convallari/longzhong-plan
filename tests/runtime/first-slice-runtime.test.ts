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

  listSlots() {
    return this.memory.listSlots();
  }

  read(slotId: Parameters<SavePort['read']>[0]) {
    return this.memory.read(slotId);
  }

  async write(save: SaveEnvelope): Promise<void> {
    if (this.writeGate !== null) await this.writeGate;
    if (this.failWrites) throw new Error('disk unavailable');
    await this.memory.write(save);
  }

  delete(slotId: Parameters<SavePort['delete']>[0]) {
    return this.memory.delete(slotId);
  }
}

const slotId = stableId.saveSlot('slot.first-slice-runtime');

function choose(clientActionId: string, actionId: string) {
  return { type: 'choose', clientActionId, actionId };
}

function intent(clientActionId: string, actionId: string, intentId: string) {
  return { type: 'confirm_intent', clientActionId, actionId, intentId };
}

async function reachGateDuty(
  runtime: ReturnType<typeof createFirstSliceRuntime>,
  prefix = 'command.runtime.route',
) {
  await runtime.dispatch(choose(`${prefix}.take-duty`, FIRST_SLICE_ACTION_IDS.takeGateDuty));
  return runtime.dispatch(
    intent(
      `${prefix}.confirm-intent`,
      FIRST_SLICE_ACTION_IDS.confirmOrder,
      FIRST_SLICE_INTENT_IDS.restateLordOrder,
    ),
  );
}

async function reachKongmingAwakens(
  runtime: ReturnType<typeof createFirstSliceRuntime>,
  prefix = 'command.runtime.route',
) {
  await reachGateDuty(runtime, prefix);
  return runtime.dispatch(
    choose(`${prefix}.perform-duty`, FIRST_SLICE_ACTION_IDS.keepFollowersQuiet),
  );
}

describe('third-visit offline runtime', () => {
  it('creates and immediately persists a new v2 slot with the initial playable view', async () => {
    const savePort = new MemorySavePort();
    const write = vi.spyOn(savePort, 'write');
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });

    const view = await runtime.startNew(slotId);
    const saved = await savePort.read(slotId);

    expect(write).toHaveBeenCalledTimes(1);
    expect(saved).toMatchObject({
      contractVersion: 2,
      contentVersion: FIRST_SLICE_CONTENT_VERSION,
      state: { schemaVersion: 2, sceneId: view.sceneId, sequence: view.sequence },
    });
    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.thirdVisitApproach);
    expect(view.lines).toHaveLength(5);
    expect(view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.takeGateDuty,
    ]);
    expect(view.freeText).toBeNull();
    expect(view.roleLabel).toBe('刘备帐下亲卫');
    expect(view.activeDuties).toEqual([
      {
        label: '随行护卫',
        summary: '随侍刘备，护卫、传令并在职责范围内观察和行动。',
      },
    ]);
    expect(view.recapLines).toEqual([]);
    expect(view).not.toHaveProperty('state');
    expect(view).not.toHaveProperty('variantIds');
    expect(view).not.toHaveProperty('phaseId');
  });

  it('builds a strict confirm_intent action from a gate-watch option', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    await runtime.startNew(slotId);
    const gateWatch = await runtime.dispatch(
      choose('command.runtime.intent.take-duty', FIRST_SLICE_ACTION_IDS.takeGateDuty),
    );

    const action = buildGameActionForOption(
      gateWatch.view.options[0]!,
      'command.runtime.intent.confirm',
    );

    expect(gateWatch.view.freeText).toEqual({
      maxLength: 280,
      offlineBehavior: 'keep_draft_and_use_fixed_intent',
    });
    expect(action).toEqual({
      type: 'confirm_intent',
      clientActionId: 'command.runtime.intent.confirm',
      actionId: FIRST_SLICE_ACTION_IDS.confirmOrder,
      intentId: FIRST_SLICE_INTENT_IDS.restateLordOrder,
    });
  });

  it('lists safe save summaries and invalidates the current view after deletion', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    const view = await runtime.startNew(slotId);

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({
        status: 'ready',
        slotId,
        sceneId: view.sceneId,
        sceneTitle: view.sceneTitle,
        sequence: 0,
      }),
    ]);

    await runtime.deleteSlot(slotId);
    expect(await runtime.listSlots()).toEqual([]);
    expect(() => runtime.snapshot()).toThrow(/has not loaded/);
  });
});

describe('third-visit runtime save transaction', () => {
  it('publishes a valid transition only after its save write succeeds', async () => {
    const savePort = new DelegatingSavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    let releaseWrite!: () => void;
    savePort.writeGate = new Promise<void>((resolve) => {
      releaseWrite = resolve;
    });

    const pending = runtime.dispatch(
      choose('command.runtime.write-order', FIRST_SLICE_ACTION_IDS.takeGateDuty),
    );
    await Promise.resolve();

    expect(runtime.snapshot().sequence).toBe(0);
    releaseWrite();
    const result = await pending;
    expect(result.view.sequence).toBe(1);
    expect(runtime.snapshot().sequence).toBe(1);
  });

  it('keeps the published state unchanged when persistence fails and permits exact retry', async () => {
    const savePort = new DelegatingSavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    savePort.failWrites = true;
    const command = choose('command.runtime.write-fail', FIRST_SLICE_ACTION_IDS.takeGateDuty);

    await expect(runtime.dispatch(command)).rejects.toThrow('disk unavailable');
    expect(runtime.snapshot().sequence).toBe(0);
    expect((await savePort.read(slotId))?.state.sequence).toBe(0);

    savePort.failWrites = false;
    const recovered = await runtime.dispatch(command);
    expect(recovered.status).toBe('applied');
    expect(recovered.view.sequence).toBe(1);
  });
});

describe('third-visit runtime dispatch boundaries', () => {
  it('does not rewrite the save for rejected actions or duplicate commands', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const write = vi.spyOn(savePort, 'write');
    const command = choose('command.runtime.duplicate', FIRST_SLICE_ACTION_IDS.takeGateDuty);

    const first = await runtime.dispatch(command);
    const retry = await runtime.dispatch(
      intent(
        'command.runtime.duplicate',
        FIRST_SLICE_ACTION_IDS.confirmOrder,
        FIRST_SLICE_INTENT_IDS.restateLordOrder,
      ),
    );
    const replay = await runtime.dispatch(
      choose('command.runtime.action-replay', FIRST_SLICE_ACTION_IDS.takeGateDuty),
    );
    const rejected = await runtime.dispatch(
      choose('command.runtime.rejected', FIRST_SLICE_ACTION_IDS.continueToDeparture),
    );

    expect(write).toHaveBeenCalledTimes(1);
    expect(retry.status).toBe('already_applied');
    expect(replay.status).toBe('rejected');
    expect(rejected.status).toBe('rejected');
    expect((await savePort.read(slotId))?.updatedAtMs).toBe(first.savedAtMs);
  });

  it('strictly rejects malformed external actions before they reach the domain or save port', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const write = vi.spyOn(savePort, 'write');

    await expect(
      runtime.dispatch({
        ...choose('command.runtime.malformed', FIRST_SLICE_ACTION_IDS.takeGateDuty),
        hiddenEffect: true,
      }),
    ).rejects.toThrow(/unknown fields/);
    expect(write).not.toHaveBeenCalled();
    expect(runtime.snapshot().sequence).toBe(0);
  });

  it('serializes concurrent dispatch calls in invocation order', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    await runtime.startNew(slotId);

    const first = runtime.dispatch(
      choose('command.runtime.concurrent.1', FIRST_SLICE_ACTION_IDS.takeGateDuty),
    );
    const second = runtime.dispatch(
      intent(
        'command.runtime.concurrent.2',
        FIRST_SLICE_ACTION_IDS.confirmOrder,
        FIRST_SLICE_INTENT_IDS.restateLordOrder,
      ),
    );
    const [, result] = await Promise.all([first, second]);

    expect(result.status).toBe('applied');
    expect(result.view.sequence).toBe(2);
    expect(result.view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
    expect(result.view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.keepFollowersQuiet,
      FIRST_SLICE_ACTION_IDS.checkHorsesAndPerimeter,
      FIRST_SLICE_ACTION_IDS.holdPosition,
    ]);
  });
});

describe('third-visit runtime restore and feedback', () => {
  it('restores intermediate and completed views without replaying effects', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const awakening = await reachKongmingAwakens(runtime, 'command.runtime.restore');

    const afterReload = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    const restoredAwakening = await afterReload.load(slotId);
    expect(restoredAwakening.sceneId).toBe(FIRST_SLICE_SCENE_IDS.kongmingAwakens);
    expect(restoredAwakening.sequence).toBe(awakening.view.sequence);

    await afterReload.dispatch(
      choose(
        'command.runtime.restore.continue-awakening',
        FIRST_SLICE_ACTION_IDS.continueToAwakening,
      ),
    );
    const completion = await afterReload.dispatch(
      choose(
        'command.runtime.restore.continue-departure',
        FIRST_SLICE_ACTION_IDS.continueToDeparture,
      ),
    );
    expect(completion.view.completion).toBe('third_visit_complete');

    const completedReload = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    expect((await completedReload.load(slotId)).completion).toBe('third_visit_complete');
    expect(completedReload.snapshot()).toEqual(completion.view);
  });

  it('returns action feedback separately from the next persisted view and reloads it', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    await runtime.dispatch(
      choose('command.runtime.feedback.take-duty', FIRST_SLICE_ACTION_IDS.takeGateDuty),
    );
    const gateDuty = await runtime.dispatch(
      intent(
        'command.runtime.feedback.confirm-order',
        FIRST_SLICE_ACTION_IDS.confirmOrder,
        FIRST_SLICE_INTENT_IDS.restateLordOrder,
      ),
    );

    expect(gateDuty.view.recentFeedbackLines.map((line) => line.lineId)).toEqual([
      'line.act4.gate.player.order',
      'line.act4.gate.zhang-fei.order',
    ]);
    expect(gateDuty.view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.gateDuty);
    expect(gateDuty.view.lines.map((line) => line.lineId)).not.toContain(
      'line.act4.gate.player.order',
    );

    const restored = await createFirstSliceRuntime({
      savePort,
      clock: new SequenceClock(),
    }).load(slotId);
    expect(restored.recentFeedbackLines).toEqual(gateDuty.view.recentFeedbackLines);
  });
});

describe('third-visit runtime content compatibility', () => {
  it('rejects a save whose content version is not the runtime content version', async () => {
    const base = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort: base, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const current = (await base.read(slotId))!;
    const incompatible = parseSaveEnvelope({
      ...current,
      contentVersion: 'longzhong.slice-001.obsolete',
      state: { ...current.state, contentVersion: 'longzhong.slice-001.obsolete' },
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
});

describe('third-visit runtime save identity checks', () => {
  it('rejects mismatched slots, chapters, unknown scenes, and scene-act mismatches', async () => {
    const base = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort: base, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const current = (await base.read(slotId))!;
    const otherSlot = stableId.saveSlot('slot.other-first-slice');
    const cases = [
      {
        label: 'slot mismatch',
        save: parseSaveEnvelope({ ...current, slotId: otherSlot }),
        message: /Save slot mismatch/,
      },
      {
        label: 'chapter mismatch',
        save: parseSaveEnvelope({
          ...current,
          state: { ...current.state, chapterId: 'other-chapter' },
        }),
        message: /cannot load chapter/,
      },
      {
        label: 'unknown scene',
        save: parseSaveEnvelope({
          ...current,
          state: { ...current.state, sceneId: 'scene.unknown-first-slice' },
        }),
        message: /Unknown first-slice scene/,
      },
      {
        label: 'scene-act mismatch',
        save: parseSaveEnvelope({
          ...current,
          state: { ...current.state, actId: 'act.longzhong.other' },
        }),
        message: /does not belong to act/,
      },
    ];

    for (const item of cases) {
      const lyingPort: SavePort = {
        listSlots: () => Promise.resolve([slotId]),
        read: () => Promise.resolve(item.save),
        write: () => Promise.resolve(),
        delete: () => Promise.resolve(),
      };
      await expect(
        createFirstSliceRuntime({ savePort: lyingPort, clock: new SequenceClock() }).load(slotId),
        item.label,
      ).rejects.toThrow(item.message);
    }
  });

  it('refuses to silently overwrite an existing save slot', async () => {
    const savePort = new MemorySavePort();
    await createFirstSliceRuntime({ savePort, clock: new SequenceClock() }).startNew(slotId);

    await expect(
      createFirstSliceRuntime({ savePort, clock: new SequenceClock() }).startNew(slotId),
    ).rejects.toThrow(/already exists/);
  });
});

describe('memory save adapter isolation', () => {
  it('isolates returned objects and supports sorted listing and deletion', async () => {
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
    expect(await savePort.listSlots()).toEqual([slotId]);
    expect(await savePort.read(earlierSlot)).toBeNull();
  });
});
