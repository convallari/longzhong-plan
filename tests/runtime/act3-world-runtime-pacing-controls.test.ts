import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort, createAct3WorldRuntime } from '../../packages/game-runtime/src/index';

function observationResponse(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: 'world-action.act3.observe-situation',
    resolution: { kind: 'world_action_result', status: 'success' },
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: [stableId.character('liu-bei')],
        text: '刘备观察眼前现场。',
      },
    ],
    responseRequiredFromCharacterIds: [],
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 5_000,
  };
}

describe('Act3WorldRuntime revision and pacing controls', () => {
  it('pauses without changing the last valid revision when a proposal is stale', async () => {
    const runtime = createAct3WorldRuntime({
      savePort: new MemoryWorldSavePort(),
      clock: { nowMs: () => 100 },
    });
    await runtime.startNew('slot.world.stale');
    const request = runtime.requestFor('liu-bei', 'request.world.stale.1');
    await expect(
      runtime.commitEvolution(request, { ...observationResponse(request), basedOnRevision: 99 }),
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
