import { describe, expect, it } from 'vitest';

import { MockAiPort } from '../../apps/game-web/src/ai/mock-ai-port';
import { createGameWebConfig } from '../../apps/game-web/src/config';
import { Act3WorldController, GameWebController } from '../../apps/game-web/src/controller';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '../../packages/contracts/src/index';
import { MemorySavePort, MemoryWorldSavePort } from '../../packages/game-runtime/src/index';

function testWindow(): Window {
  return {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
  } as unknown as Window;
}

function testSession(worldAi: WorldAiPort = new MockAiPort()) {
  const worldSavePort = new MemoryWorldSavePort();
  let commandSequence = 0;
  let requestSequence = 0;
  const commandId = () => stableId.command(`command.world-session.${++commandSequence}`);
  const requestId = () => stableId.request(`request.world-session.${++requestSequence}`);
  const resources = {
    config: createGameWebConfig('preview'),
    controller: new GameWebController(
      new MemorySavePort(),
      { nowMs: () => 100 + commandSequence },
      commandId,
    ),
    worldController: new Act3WorldController(
      worldSavePort,
      { nowMs: () => 100 + commandSequence },
      commandId,
      requestId,
      worldAi,
    ),
    close: async () => undefined,
  };
  const session = new Act3WorldSessionModel(testWindow(), async () => ({
    status: 'ready',
    resources,
  }));
  return { session, worldSavePort };
}

class AlwaysIllegalWorldAi implements WorldAiPort {
  readonly requests: AiWorldEvolutionRequest[] = [];

  evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.requests.push(request);
    return Promise.resolve({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.meet-kongming',
      publicText: '跳过眼前过程。',
      observableAction: '一个不合法的事件试图写入。',
      addressedCharacterIds: [],
      timeAdvanceMs: 0,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '异常',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
  }
}

describe('Act3WorldSessionModel', () => {
  it('renders the player words and the resulting reaction in one append-only现场记录', async () => {
    const { session, worldSavePort } = testSession();
    await session.boot();
    await session.startNew();
    const playerText = '我先问路上的泥泞，再同主公商量该带哪些物件。';

    expect(await session.submit(playerText)).toBe(true);

    const events = session.getSnapshot().view?.events ?? [];
    expect(events.slice(-2).map((event) => event.text)).toEqual([
      playerText,
      expect.stringContaining(playerText.slice(0, 20)),
    ]);
    const slotId = (await worldSavePort.listSlots())[0]!;
    expect(JSON.stringify(await worldSavePort.read(slotId))).toContain(playerText);
    expect(
      session
        .getSnapshot()
        .view?.relationships.find((relationship) => relationship.characterId === 'liu-bei'),
    ).toMatchObject({ trust: 56, recentEvidence: [{ delta: 1 }] });
  });

  it('freezes simulation time while paused and when returning to the directory', async () => {
    const { session } = testSession();
    await session.boot();
    await session.startNew();
    expect(await session.tick(1_000)).toBe(true);
    const activeTime = session.getSnapshot().view!.simulationTimeMs;

    expect(await session.pause()).toBe(true);
    expect(await session.tick(50_000)).toBe(false);
    expect(session.getSnapshot().view?.simulationTimeMs).toBe(activeTime);
    expect(await session.resume()).toBe(true);
    expect(await session.returnToDirectory()).toBe(true);
    expect(session.getSnapshot()).toMatchObject({ phase: 'directory', view: null });
  });

  it('repairs once, then automatically pauses without losing the accepted player event', async () => {
    const ai = new AlwaysIllegalWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('我不会替主公写信，只先检查随行物件。')).toBe(false);

    expect(ai.requests).toHaveLength(2);
    expect(ai.requests[1]?.repairOfRequestId).toBe(ai.requests[0]?.requestId);
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      revision: 1,
    });
    expect(session.getSnapshot().view?.events.at(-1)?.text).toBe(
      '我不会替主公写信，只先检查随行物件。',
    );
  });
});
