import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldSaveEnvelope,
  stableId,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';
import { MemoryWorldSavePort, createAct3WorldRuntime } from '../../packages/game-runtime/src/index';

function responseFor(
  request: AiWorldEvolutionRequest,
  actionTag = 'world-action.act3.respond-to-player',
  overrides: Record<string, unknown> = {},
) {
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag,
    publicText: '眼前的人依照当前所知作出回应。',
    observableAction: '他的行动发生在当前地点，没有替任何人越权。',
    addressedCharacterIds: [],
    timeAdvanceMs: 1_000,
    evidence: request.playerInput
      ? [{ kind: 'considered_expression', summary: '这句话与眼前准备有关' }]
      : [],
    beliefUpdates: [],
    goalUpdate: null,
    emotionalState: '专注于眼前事务',
    destinationLocationId: null,
    nextDecisionInMs: 5_000,
    ...overrides,
  };
}

describe('Act3WorldRuntime persistence', () => {
  it('lists a pre-live-AI v3 save as incompatible and refuses to load it', async () => {
    const port = new MemoryWorldSavePort();
    const state = createAct3WorldInitialState('world-draft-001');
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId: 'slot.world.pre-live-ai',
        contentVersion: state.contentVersion,
        createdAtMs: 10,
        updatedAtMs: 10,
        state,
      }),
    );
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ slotId: 'slot.world.pre-live-ai', compatible: false }),
    ]);
    await expect(runtime.load('slot.world.pre-live-ai')).rejects.toThrow(/incompatible/i);
  });
});

describe('Act3WorldRuntime event persistence', () => {
  it('projects the complete scene presentation contract instead of leaving UI decisions to React', async () => {
    const runtime = createAct3WorldRuntime({
      savePort: new MemoryWorldSavePort(),
      clock: { nowMs: () => 100 },
    });

    const view = await runtime.startNew('slot.world.presentation');

    expect(view.scenePresentation).toEqual({
      chapterLabel: '第三幕 · 两顾空山',
      title: '新野住处',
      progressLabel: '一顾 · 准备',
      observation: '徐庶荐举卧龙后不久，案上礼单与行装尚未收起，门外马匹待备。',
      presentCharacterNames: ['刘备', '关羽', '张飞'],
      objectiveLabel: '完成第一次求访',
      dutyLabel: '随行准备与亲卫照应',
      folio: { left: 2, right: 3 },
      interaction: {
        label: '直接介入',
        prompt:
          '直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。',
        placeholder: '直接说一句话、问一个问题，或写下此刻准备采取的行动。',
        maxLength: 1_000,
        submitLabel: '介入现场',
        continueLabel: '继续剧情',
        continueSummary: '推进眼前的现场。',
      },
    });
    expect(view.duties).toEqual([
      {
        dutyId: 'duty.act3.retinue-preparation',
        label: '随行准备与亲卫照应',
      },
    ]);
    expect(view.historyEntries).toEqual([]);
  });

  it('saves player words before AI, commits the accepted event, and restores exact history', async () => {
    const port = new MemoryWorldSavePort();
    const runtime = createAct3WorldRuntime({
      savePort: port,
      clock: { nowMs: () => 100 },
    });
    const slotId = stableId.saveSlot('slot.world.runtime');
    await runtime.startNew(slotId);
    const submitted = await runtime.submitPlayerInput(
      'command.world.runtime.1',
      '我想先问清路况，再决定礼物如何携带。',
      'request.world.runtime.1',
    );
    expect(submitted.view.events.at(-1)).toMatchObject({
      lineKind: 'thought',
      speakerName: '我',
    });
    expect(submitted.request?.actor.characterId).toBe('liu-bei');
    expect(JSON.stringify(await port.read(slotId))).toContain('我想先问清路况');

    await runtime.commitEvolution(submitted.request!, responseFor(submitted.request!));
    const restored = await createAct3WorldRuntime({
      savePort: port,
      clock: { nowMs: () => 200 },
    }).load(slotId);
    expect(restored.events.map((event) => event.text)).toEqual([
      '我想先问清路况，再决定礼物如何携带。',
      '眼前的人依照当前所知作出回应。',
    ]);
    expect(restored.events[1]).toMatchObject({
      lineKind: 'dialogue',
      speakerName: '刘备',
    });
    expect(restored.relationships.find((item) => item.characterId === 'liu-bei')?.trust).toBe(56);
  });
});

describe('Act3WorldRuntime revision and pacing', () => {
  it('pauses without changing the last valid revision when a proposal is stale', async () => {
    const runtime = createAct3WorldRuntime({
      savePort: new MemoryWorldSavePort(),
      clock: { nowMs: () => 100 },
    });
    await runtime.startNew('slot.world.stale');
    const request = runtime.requestFor('liu-bei', 'request.world.stale.1');
    await expect(
      runtime.commitEvolution(request, {
        ...responseFor(request, 'world-action.act3.observe-situation'),
        basedOnRevision: 99,
      }),
    ).rejects.toThrow(/revision/i);
    expect(runtime.snapshot()).toMatchObject({ paused: true, pauseReason: 'invalid_proposal' });
    expect(runtime.snapshot().revision).toBe(0);
  });

  it('does not add offline elapsed time on load and supports explicit pause/resume', async () => {
    const port = new MemoryWorldSavePort();
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });
    const slotId = stableId.saveSlot('slot.world.pause');
    await runtime.startNew(slotId);
    await runtime.tick(3_000, 'request.world.pause.tick');
    await runtime.pause();
    const before = (await port.read(slotId))!.state;
    const restored = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 999_999 } });
    await restored.load(slotId);
    const after = (await port.read(slotId))!.state;
    expect(after.simulationTimeMs).toBe(before.simulationTimeMs);
    expect(after.characterStates.map((character) => character.nextDecisionAtMs)).toEqual(
      before.characterStates.map((character) => character.nextDecisionAtMs),
    );
    await restored.resume();
    expect(restored.snapshot().paused).toBe(false);
  });

  it('prepares the next scene decision immediately when the player asks to continue', async () => {
    const runtime = createAct3WorldRuntime({
      savePort: new MemoryWorldSavePort(),
      clock: { nowMs: () => 100 },
    });
    await runtime.startNew('slot.world.continue');

    const step = await runtime.continueScene('request.world.continue.1');

    expect(step.request?.actor.characterId).toBe('liu-bei');
    expect(step.view.revision).toBe(0);
  });
});
