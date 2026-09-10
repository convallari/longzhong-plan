import { describe, expect, it } from 'vitest';

import { parseWorldSaveEnvelope, stableId } from '../../packages/contracts/src/index';
import { createCampaignWorldInitialState } from '../../packages/game-domain/src/index';
import {
  createCampaignWorldRuntime,
  MemoryWorldSavePort,
} from '../../packages/game-runtime/src/index';

function stateWithActiveMiniGameHook() {
  const initial = createCampaignWorldInitialState();
  return {
    ...initial,
    sceneId: 'scene.act1.support-breakthrough' as const,
    attractors: initial.attractors.map((attractor) =>
      attractor.attractorId === 'attractor.act1.xushu-recognizes-formation'
        ? { ...attractor, status: 'satisfied' as const, pressure: 100 }
        : attractor,
    ),
  };
}

const launchRequest = {
  protocolVersion: 1 as const,
  runId: 'run.runtime.minigame-1',
  minigameId: 'tactical_lane_defense',
  scenarioId: 'scenario.act1.signal-drill',
  difficultyPresetId: 'difficulty.standard',
  seed: 'seed.runtime.minigame-1',
  dutyId: 'duty.act1.field-verification',
  locale: 'zh-CN',
  accessibility: {
    reducedMotion: false,
    subtitles: true,
    musicVolume: 70,
    effectsVolume: 70,
  },
};

describe('campaign mini-game runtime boundary', () => {
  it('persists issue/commit through the normal save queue without any AI step', async () => {
    const savePort = new MemoryWorldSavePort();
    const slotId = stableId.saveSlot('slot.runtime.minigame');
    const state = stateWithActiveMiniGameHook();
    await savePort.write(
      parseWorldSaveEnvelope({
        contractVersion: 8,
        slotId,
        contentVersion: state.contentVersion,
        createdAtMs: 1,
        updatedAtMs: 1,
        state,
      }),
    );
    const runtime = createCampaignWorldRuntime({
      savePort,
      clock: { nowMs: () => 100 },
    });
    await runtime.load(slotId);

    const issued = await runtime.issueMiniGame(launchRequest);
    expect(issued.request.runId).toBe(launchRequest.runId);
    expect(issued.view.miniGame?.status).toBe('issued');

    const committed = await runtime.completeMiniGame({
      contractVersion: 1,
      runId: launchRequest.runId,
      minigameId: launchRequest.minigameId,
      outcome: 'success',
      score: 75,
      tags: ['signal_clear'],
      completedAtMs: 200,
      stats: { protected_units: 7, signal_errors: 1, reserve_called: false },
    });
    expect(committed.view.miniGame).toMatchObject({
      status: 'consumed',
      result: {
        score: 75,
        metricEffect: { metricId: 'coordination', metricLabel: '协同', delta: 5 },
      },
    });
    expect(committed.view.metrics.find((metric) => metric.metricId === 'coordination')?.value).toBe(
      55,
    );

    const saved = await savePort.read(slotId);
    expect(saved?.state.campaign.miniGameRuns[0]?.status).toBe('consumed');
  });

  it('persists a player-confirmed abandonment and its deterministic penalty', async () => {
    const savePort = new MemoryWorldSavePort();
    const slotId = stableId.saveSlot('slot.runtime.minigame-abandon');
    const state = stateWithActiveMiniGameHook();
    await savePort.write(
      parseWorldSaveEnvelope({
        contractVersion: 8,
        slotId,
        contentVersion: state.contentVersion,
        createdAtMs: 1,
        updatedAtMs: 1,
        state,
      }),
    );
    const runtime = createCampaignWorldRuntime({ savePort, clock: { nowMs: () => 100 } });
    await runtime.load(slotId);
    const issued = await runtime.issueMiniGame({
      ...launchRequest,
      runId: 'run.runtime.minigame-abandon',
    });
    const abandoned = await runtime.abandonMiniGame(issued.request.runId);
    expect(abandoned.view.miniGame).toMatchObject({
      status: 'consumed',
      result: {
        outcome: 'failed',
        score: 0,
        metricEffect: { metricId: 'coordination', metricLabel: '协同', delta: -5 },
      },
    });
    expect(abandoned.view.metrics.find((metric) => metric.metricId === 'coordination')?.value).toBe(
      45,
    );
  });
});
