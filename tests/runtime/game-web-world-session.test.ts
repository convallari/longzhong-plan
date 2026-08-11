import { describe, expect, it, vi } from 'vitest';

import { createGameWebConfig } from '../../apps/game-web/src/config';
import { Act3WorldController } from '../../apps/game-web/src/controller';
import type { LocalStorageLegacySavePort } from '../../apps/game-web/src/storage/local-storage-legacy-save-port';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort } from '../../packages/game-runtime/src/index';

const DESTINATION_TEXT: Readonly<Record<string, string>> = {
  'location.act3.longzhong-road': '隆中山道',
  'location.act3.longzhong-foothill': '卧龙岗下',
  'location.act3.cottage-exterior': '草庐外',
  'location.act3.longzhong-village': '隆中村舍',
  'location.act3.return-road': '归途',
};

function testWindow(): Window {
  return {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
  } as unknown as Window;
}

class AcceptingWorldAi implements WorldAiPort {
  readonly requests: AiWorldEvolutionRequest[] = [];

  evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.requests.push(request);
    const action =
      request.allowedActions.find(
        (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
      ) ??
      (request.visibleEvents.length > 0
        ? request.allowedActions.find(
            (candidate) => candidate.actionTag === 'world-action.act3.move',
          )
        : undefined) ??
      request.allowedActions[0]!;
    const destination = action.allowedLocationIds[0] ?? null;
    const progressionLabel = ['草庐外', '归途'].find((label) => action.description.includes(label));
    const progressionText =
      progressionLabel === '草庐外'
        ? '人物略过寻常路程，已经抵达草庐外。'
        : progressionLabel === '归途'
          ? '人物离开草庐，已经踏上归途。'
          : null;
    return Promise.resolve({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: action.actionTag,
      publicText:
        request.playerInput === undefined
          ? destination === null
            ? progressionText === null
              ? '人物继续观察眼前现场。'
              : progressionText
            : `人物带队前往${DESTINATION_TEXT[destination] ?? destination}。`
          : `我听见了：${request.playerInput}`,
      observableAction: '人物只依据自己知道的事作出可观察回应。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence:
        request.playerInput === undefined
          ? []
          : [{ kind: 'considered_expression', summary: '玩家主动表达了当前判断' }],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: request.actor.emotionalState,
      destinationLocationId: destination,
      nextDecisionInMs: 45_000,
    });
  }
}

function testSession(worldAi: WorldAiPort = new AcceptingWorldAi(), liveAi = true) {
  const worldSavePort = new MemoryWorldSavePort();
  let commandSequence = 0;
  let requestSequence = 0;
  const commandId = () => stableId.command(`command.world-session.${++commandSequence}`);
  const requestId = () => stableId.request(`request.world-session.${++requestSequence}`);
  const resources = {
    config: createGameWebConfig('preview', liveAi ? 'https://gateway.example.invalid' : null),
    worldController: new Act3WorldController(
      worldSavePort,
      { nowMs: () => 100 + commandSequence },
      commandId,
      requestId,
      worldAi,
    ),
    legacySavePort: {
      listSlots: async () => [],
      delete: async () => undefined,
    } as unknown as LocalStorageLegacySavePort,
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
    if (request.playerInput === undefined) {
      return new AcceptingWorldAi().evolveWorld(request);
    }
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

class DeferredWorldAi implements WorldAiPort {
  private resolveResponse: ((response: AiWorldEvolutionResponse) => void) | null = null;
  request: AiWorldEvolutionRequest | null = null;

  evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.request = request;
    return new Promise((resolve) => {
      this.resolveResponse = resolve;
    });
  }

  resolve(): void {
    const request = this.request!;
    const resolveResponse = this.resolveResponse!;
    this.request = null;
    this.resolveResponse = null;
    void new AcceptingWorldAi().evolveWorld(request).then(resolveResponse);
  }
}

describe('Act3WorldSessionModel', () => {
  it('does not create or load a third-act world without a real AI gateway', async () => {
    const { session, worldSavePort } = testSession(new AcceptingWorldAi(), false);
    await session.boot();

    expect(session.getSnapshot()).toMatchObject({ phase: 'directory', aiMode: 'disabled' });
    expect(await session.startNew()).toBe(false);
    expect(await worldSavePort.listSlots()).toEqual([]);
    expect(session.getSnapshot().message).toMatch(/真实 AI|真实AI/u);
  });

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

  it('publishes the exact player words before waiting for the real AI response', async () => {
    const ai = new DeferredWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    const start = session.startNew();
    await vi.waitFor(() => expect(ai.request).not.toBeNull());
    ai.resolve();
    await start;

    const submission = session.submit('哈哈');
    await vi.waitFor(() => expect(ai.request?.playerInput).toBe('哈哈'));

    expect(session.getSnapshot()).toMatchObject({ busy: true });
    expect(session.getSnapshot().view?.events.at(-1)).toMatchObject({
      actorId: 'player',
      text: '哈哈',
    });

    ai.resolve();
    await expect(submission).resolves.toBe(true);
  });
});

describe('Act3WorldSessionModel narrative continuation', () => {
  it('starts the first real world evolution from the new-game click without a timer delay', async () => {
    const ai = new AcceptingWorldAi();
    const { session } = testSession(ai);
    await session.boot();

    expect(await session.startNew()).toBe(true);

    expect(ai.requests).toHaveLength(1);
    expect(session.getSnapshot().view?.events).toHaveLength(1);
    expect(session.getSnapshot()).toMatchObject({ phase: 'playing', busy: false });
  });

  it('continues at the next narrative decision immediately instead of counting wall-clock seconds', async () => {
    const ai = new AcceptingWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.continueScene()).toBe(true);

    expect(ai.requests).toHaveLength(2);
    expect(session.getSnapshot().view?.events).toHaveLength(2);
  });

  it('commits one explicitly addressed reply after the player event in strict revision order', async () => {
    const { session } = testSession();
    await session.boot();
    await session.startNew();

    expect(await session.submit('张将军，我想先听听你为何不信卧龙之名。')).toBe(true);

    expect(
      session
        .getSnapshot()
        .view?.events.slice(-2)
        .map((event) => ({ revision: event.revision, actorId: event.actorId })),
    ).toEqual([
      { revision: 2, actorId: 'player' },
      { revision: 3, actorId: 'zhang-fei' },
    ]);
  });

  it('freezes background world scheduling while the game is paused or in the directory', async () => {
    const { session } = testSession();
    await session.boot();
    await session.startNew();
    expect(await session.continueScene()).toBe(true);
    const activeRevision = session.getSnapshot().view!.revision;

    expect(await session.pause()).toBe(true);
    expect(await session.tick(50_000)).toBe(false);
    expect(session.getSnapshot().view?.revision).toBe(activeRevision);
    expect(await session.resume()).toBe(true);
    expect(await session.returnToDirectory()).toBe(true);
    expect(session.getSnapshot()).toMatchObject({ phase: 'directory', view: null });
  });
});

describe('Act3WorldSessionModel failure handling', () => {
  it('repairs once, then automatically pauses without losing the accepted player event', async () => {
    const ai = new AlwaysIllegalWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('我不会替主公写信，只先检查随行物件。')).toBe(false);

    expect(ai.requests).toHaveLength(3);
    expect(ai.requests[2]?.repairOfRequestId).toBe(ai.requests[1]?.requestId);
    expect(ai.requests[2]?.constraints).toContain(
      '上一个提案未通过本地验证：AI world action is not allowed',
    );
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      revision: 2,
    });
    expect(session.getSnapshot().view?.events.at(-1)?.text).toBe(
      '我不会替主公写信，只先检查随行物件。',
    );
    expect(session.getSnapshot().message).toContain('AI 选择了当前现场不允许的行动');
  });
});
