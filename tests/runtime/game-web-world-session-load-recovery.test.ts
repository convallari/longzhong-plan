import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort, createAct3WorldRuntime } from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi, testSession } from './support/game-web-world-session-support';

class FailingAfterOpeningWorldAi extends AcceptingWorldAi {
  private opened = false;

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (!this.opened) {
      this.opened = true;
      return super.evolveWorld(request);
    }
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

class AlwaysFailingWorldAi extends AcceptingWorldAi {
  override evolveWorld(): Promise<AiWorldEvolutionResponse> {
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

async function savedReactionStage() {
  const port = new MemoryWorldSavePort();
  const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });
  const slotId = stableId.saveSlot('slot.world-session.reload-interaction');
  await runtime.startNew(slotId);
  const submitted = await runtime.submitPlayerInput(
    'command.world-session.reload-interaction',
    '主公，此事还请继续说完。',
    'request.world-session.reload-arbitration',
  );
  await runtime.commitArbitration(submitted.arbitrationRequest, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: submitted.arbitrationRequest.requestId,
    basedOnRevision: submitted.arbitrationRequest.worldRevision,
    speechAct: 'request',
    responseNeed: 'required',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'addressed' }],
  });
  return { port, runtime, slotId };
}

describe('Act3WorldSessionModel continue-save recovery', () => {
  it('resumes a saved reaction stage immediately', async () => {
    const { port, slotId } = await savedReactionStage();
    const { session } = testSession(new AcceptingWorldAi(), true, port);
    await session.boot();

    expect(await session.load(slotId)).toBe(true);
    expect(session.getSnapshot().view?.interactionStage).toBeNull();
    expect(
      session.getSnapshot().view?.events.filter((event) => event.actorId === 'player'),
    ).toHaveLength(1);
  });

  it('resumes a saved arbitration stage immediately', async () => {
    const port = new MemoryWorldSavePort();
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });
    const slotId = stableId.saveSlot('slot.world-session.reload-arbitration');
    await runtime.startNew(slotId);
    await runtime.submitPlayerInput(
      'command.world-session.reload-arbitration',
      '我去传令。',
      'request.world-session.reload-arbitration',
      'player_action',
    );
    const ai = new AcceptingWorldAi();
    const { session } = testSession(ai, true, port);
    await session.boot();

    expect(await session.load(slotId)).toBe(true);
    expect(session.getSnapshot().view?.interactionStage).toBeNull();
    expect(ai.requests).toHaveLength(1);
  });
});

it('does not automatically retry a persisted AI failure while continuing a save', async () => {
  const first = testSession(new FailingAfterOpeningWorldAi());
  await first.session.boot();
  await first.session.startNew();
  expect(await first.session.submit('主公，我去传令。', 'action')).toBe(false);
  const slotId = (await first.worldSavePort.listSlots())[0]!;
  await first.session.close();
  const recoveringAi = new AcceptingWorldAi();
  const second = testSession(recoveringAi, true, first.worldSavePort);
  await second.session.boot();

  expect(await second.session.load(slotId)).toBe(true);
  expect(second.session.getSnapshot().view).toMatchObject({
    paused: true,
    pauseReason: 'ai_failure',
    interactionStage: 'awaiting_reactions',
  });
  expect(recoveringAi.requests).toHaveLength(0);
});

it('refreshes the authoritative AI failure when resuming a paused interrupted beat', async () => {
  const { port, runtime, slotId } = await savedReactionStage();
  await runtime.pause();
  const { session } = testSession(new AlwaysFailingWorldAi(), true, port);
  await session.boot();
  expect(await session.load(slotId)).toBe(true);

  expect(await session.resume()).toBe(false);
  expect(session.getSnapshot().view).toMatchObject({
    paused: true,
    pauseReason: 'ai_failure',
    interactionStage: 'awaiting_reactions',
  });
});
