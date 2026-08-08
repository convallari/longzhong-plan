import { describe, expect, it, vi } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import type { Clock, SaveEnvelope, SavePort } from '../../packages/contracts/src/index';
import { parseSaveEnvelope, stableId } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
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

async function reachCheckpoint(runtime: ReturnType<typeof createFirstSliceRuntime>) {
  await runtime.dispatch(choose('command.runtime.accept', FIRST_SLICE_ACTION_IDS.acceptDelivery));
  await runtime.dispatch(
    choose('command.runtime.material', FIRST_SLICE_ACTION_IDS.selectLocalConditions),
  );
  await runtime.dispatch(choose('command.runtime.verify', FIRST_SLICE_ACTION_IDS.verifyReceipt));
  await runtime.dispatch(
    intent(
      'command.runtime.answer',
      FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
      'intent.answer.grounded-observation',
    ),
  );
  await runtime.dispatch(
    intent(
      'command.runtime.followup',
      FIRST_SLICE_ACTION_IDS.followupProvideEvidence,
      'intent.followup.provide-evidence',
    ),
  );
  return runtime.dispatch(
    choose('command.runtime.report', FIRST_SLICE_ACTION_IDS.reportAccuratePrivate),
  );
}

describe('first-slice offline runtime', () => {
  it('creates and immediately persists a new slot with the initial playable view', async () => {
    const savePort = new MemorySavePort();
    const write = vi.spyOn(savePort, 'write');
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });

    const view = await runtime.startNew(slotId);
    const saved = await savePort.read(slotId);

    expect(write).toHaveBeenCalledTimes(1);
    expect(saved?.state.sceneId).toBe(view.sceneId);
    expect(saved?.state.sequence).toBe(view.sequence);
    expect(view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.authorizedDelivery);
    expect(view.lines).toHaveLength(4);
    expect(view.options).toHaveLength(4);
    expect(view.freeText).toBeNull();
    expect(view.roleLabel).toBe('刘备帐下亲卫');
    expect(view.activeDuties).toEqual([
      { label: '随侍护卫', summary: '随刘备行止，守卫并执行明确交办。' },
    ]);
    expect(view.recapLines).toEqual([]);
    expect(view).not.toHaveProperty('state');
    expect(view).not.toHaveProperty('variantIds');
    expect(view).not.toHaveProperty('phaseId');
  });

  it('builds a strict confirm_intent action from an intent option', async () => {
    const runtime = createFirstSliceRuntime({
      savePort: new MemorySavePort(),
      clock: new SequenceClock(),
    });
    await runtime.startNew(slotId);
    await runtime.dispatch(
      choose('command.runtime.intent.accept', FIRST_SLICE_ACTION_IDS.acceptDelivery),
    );
    await runtime.dispatch(
      choose('command.runtime.intent.material', FIRST_SLICE_ACTION_IDS.selectLocalConditions),
    );
    const encounter = await runtime.dispatch(
      choose('command.runtime.intent.verify', FIRST_SLICE_ACTION_IDS.verifyReceipt),
    );

    const action = buildGameActionForOption(
      encounter.view.options[0]!,
      'command.runtime.intent.confirm',
    );

    expect(encounter.view.freeText).toEqual({
      maxLength: 4_096,
      offlineBehavior: 'keep_draft_and_use_fixed_intent',
    });
    expect(action).toEqual({
      type: 'confirm_intent',
      clientActionId: 'command.runtime.intent.confirm',
      actionId: FIRST_SLICE_ACTION_IDS.answerGroundedObservation,
      intentId: 'intent.answer.grounded-observation',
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

describe('first-slice runtime save transaction', () => {
  it('publishes a valid transition only after its save write succeeds', async () => {
    const savePort = new DelegatingSavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    let releaseWrite!: () => void;
    savePort.writeGate = new Promise<void>((resolve) => {
      releaseWrite = resolve;
    });

    const pending = runtime.dispatch(
      choose('command.runtime.write-order', FIRST_SLICE_ACTION_IDS.acceptDelivery),
    );
    await Promise.resolve();

    expect(runtime.snapshot().sequence).toBe(0);
    releaseWrite();
    const result = await pending;
    expect(result.view.sequence).toBe(1);
    expect(runtime.snapshot().sequence).toBe(1);
  });

  it('keeps the published state unchanged when persistence fails', async () => {
    const savePort = new DelegatingSavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    savePort.failWrites = true;

    await expect(
      runtime.dispatch(choose('command.runtime.write-fail', FIRST_SLICE_ACTION_IDS.acceptDelivery)),
    ).rejects.toThrow('disk unavailable');
    expect(runtime.snapshot().sequence).toBe(0);
    expect((await savePort.read(slotId))?.state.sequence).toBe(0);

    savePort.failWrites = false;
    const recovered = await runtime.dispatch(
      choose('command.runtime.write-fail', FIRST_SLICE_ACTION_IDS.acceptDelivery),
    );
    expect(recovered.status).toBe('applied');
    expect(recovered.view.sequence).toBe(1);
  });
});

describe('first-slice runtime dispatch boundaries', () => {
  it('does not rewrite the save for rejected actions or duplicate commands', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const write = vi.spyOn(savePort, 'write');
    const command = choose('command.runtime.duplicate', FIRST_SLICE_ACTION_IDS.acceptDelivery);

    const first = await runtime.dispatch(command);
    const retry = await runtime.dispatch(
      choose('command.runtime.duplicate', FIRST_SLICE_ACTION_IDS.selectLocalConditions),
    );
    const replay = await runtime.dispatch(
      choose('command.runtime.action-replay', FIRST_SLICE_ACTION_IDS.acceptDelivery),
    );
    const rejected = await runtime.dispatch(
      choose('command.runtime.rejected', FIRST_SLICE_ACTION_IDS.acceptSealedScroll),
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
        ...choose('command.runtime.malformed', FIRST_SLICE_ACTION_IDS.acceptDelivery),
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
      choose('command.runtime.concurrent.1', FIRST_SLICE_ACTION_IDS.acceptDelivery),
    );
    const second = runtime.dispatch(
      choose('command.runtime.concurrent.2', FIRST_SLICE_ACTION_IDS.selectLocalConditions),
    );
    const [, result] = await Promise.all([first, second]);

    expect(result.status).toBe('applied');
    expect(result.view.sequence).toBe(2);
    expect(result.view.options.map((option) => option.actionId)).toEqual([
      FIRST_SLICE_ACTION_IDS.leaveWithServant,
      FIRST_SLICE_ACTION_IDS.verifyReceipt,
    ]);
  });
});

describe('first-slice runtime restore and feedback', () => {
  it('restores explicit checkpoint and identity-reveal views without replaying effects', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    const checkpoint = await reachCheckpoint(runtime);
    const checkpointSequence = checkpoint.view.sequence;

    const afterReload = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    const restoredCheckpoint = await afterReload.load(slotId);
    expect(restoredCheckpoint.sceneId).toBe(FIRST_SLICE_SCENE_IDS.sliceCheckpoint);
    expect(restoredCheckpoint.sequence).toBe(checkpointSequence);
    expect(restoredCheckpoint.recapLines.map((line) => line.lineId)).toEqual([
      'line.act3.checkpoint.recap.duty',
      'line.act3.checkpoint.recap.procedure-verify',
      'line.act3.checkpoint.recap.encounter-seen',
      'line.act3.checkpoint.recap.report-accurate',
      'line.act3.checkpoint.recap.unknown',
    ]);

    await afterReload.dispatch(
      choose('command.runtime.checkpoint.continue', FIRST_SLICE_ACTION_IDS.continueFromCheckpoint),
    );
    const reveal = await afterReload.dispatch(
      choose('command.runtime.courtyard', FIRST_SLICE_ACTION_IDS.courtyardDirectDeescalation),
    );
    expect(reveal.view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.identityReveal);

    const revealReload = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    const restoredReveal = await revealReload.load(slotId);
    expect(restoredReveal.sceneId).toBe(FIRST_SLICE_SCENE_IDS.identityReveal);
    expect(restoredReveal.sequence).toBe(reveal.view.sequence);
  });

  it('returns action feedback separately from the next persisted view', async () => {
    const savePort = new MemorySavePort();
    const runtime = createFirstSliceRuntime({ savePort, clock: new SequenceClock() });
    await runtime.startNew(slotId);
    await reachCheckpoint(runtime);
    await runtime.dispatch(
      choose('command.runtime.feedback.checkpoint', FIRST_SLICE_ACTION_IDS.continueFromCheckpoint),
    );
    await runtime.dispatch(
      choose('command.runtime.feedback.courtyard', FIRST_SLICE_ACTION_IDS.courtyardHoldPosition),
    );

    const reward = await runtime.dispatch(
      choose('command.runtime.feedback.reveal', FIRST_SLICE_ACTION_IDS.continueFromIdentityReveal),
    );

    expect(reward.view.recentFeedbackLines.map((line) => line.lineId)).toEqual([
      'line.act4.reveal.narration.counsel-begins',
      'line.act4.reveal.zhuge.fragment-cao',
      'line.act4.reveal.zhuge.fragment-sun',
      'line.act4.reveal.narration.counsel-ends',
    ]);
    expect(reward.view.sceneId).toBe(FIRST_SLICE_SCENE_IDS.sliceReward);
    expect(reward.view.lines.map((line) => line.lineId)).not.toContain(
      'line.act4.reveal.narration.counsel-begins',
    );

    const restored = await createFirstSliceRuntime({
      savePort,
      clock: new SequenceClock(),
    }).load(slotId);
    expect(restored.recentFeedbackLines).toEqual(reward.view.recentFeedbackLines);
  });
});

describe('first-slice runtime content compatibility', () => {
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

describe('first-slice runtime save identity checks', () => {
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
          state: { ...current.state, actId: 'act.longzhong.third-visit' },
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
