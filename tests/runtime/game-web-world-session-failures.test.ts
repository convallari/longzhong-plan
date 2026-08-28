import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '../../packages/contracts/src/index';
import { createGameWebConfig } from '../../apps/game-web/src/config';
import type { GameWebResources } from '../../apps/game-web/src/bootstrap';
import { Act3WorldSessionModel } from '../../apps/game-web/src/use-act3-world-session';
import type { CampaignWorldRuntimeView } from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi, testSession } from './support/game-web-world-session-support';

class AlwaysIllegalWorldAi implements WorldAiPort {
  readonly requests: AiWorldEvolutionRequest[] = [];

  arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    return new AcceptingWorldAi().arbitrateScene(request);
  }

  evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.requests.push(request);
    if (request.playerInput === undefined) return new AcceptingWorldAi().evolveWorld(request);
    return Promise.resolve({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.meet-kongming',
      resolution: { kind: 'scene_response', status: 'success' },
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '跳过眼前过程。',
        },
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          depictedCharacterIds: [],
          text: '一个不合法的事件试图写入。',
        },
      ],
      responseRequiredFromCharacterIds: [],
      timeAdvanceMs: 0,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '异常',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
  }
}

class NetworkUnavailableWorldAi extends AcceptingWorldAi {
  private playerRequestSeen = false;
  failedRequestCount = 0;

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.playerInput === undefined && !this.playerRequestSeen) {
      return super.evolveWorld(request);
    }
    this.playerRequestSeen = true;
    this.failedRequestCount += 1;
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

class UnexpectedFailureWorldAi extends AcceptingWorldAi {
  private playerRequestSeen = false;

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.playerInput === undefined && !this.playerRequestSeen) {
      return super.evolveWorld(request);
    }
    this.playerRequestSeen = true;
    return Promise.reject(new Error('Unexpected provider adapter bug'));
  }
}

class RecoveringOpeningWorldAi extends AcceptingWorldAi {
  available = false;

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (!this.available) {
      this.requests.push(request);
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    return super.evolveWorld(request);
  }
}

function settlementView(
  automaticAdvanceDelayMs: number | null,
  completed: boolean,
): CampaignWorldRuntimeView {
  return {
    paused: false,
    completed,
    act: {
      actId: 'act1.xinye-trial',
    },
    location: {
      locationId: 'location.act1.xinye-field',
    },
    historyEntries: [],
    action: {
      canSettle: automaticAdvanceDelayMs === 0,
      automaticAdvanceDelayMs,
    },
  } as unknown as CampaignWorldRuntimeView;
}

function settlementFailureSession() {
  const staleView = settlementView(0, false);
  const authoritativeView = settlementView(null, true);
  let currentView = staleView;
  let settleCalls = 0;
  let nextTimerId = 0;
  const timers = new Map<number, () => void>();
  const target = {
    setTimeout: (callback: () => void) => {
      nextTimerId += 1;
      timers.set(nextTimerId, callback);
      return nextTimerId;
    },
    clearTimeout: (timerId: number) => timers.delete(timerId),
  } as unknown as Window;
  const worldController = {
    listSlots: async () => [],
    load: async () => currentView,
    openAct: async () => ({ view: currentView, evolved: false }),
    snapshot: () => currentView,
    settleAct: async () => {
      settleCalls += 1;
      currentView = authoritativeView;
      throw new Error('Act recap commit failed after settlement');
    },
    pause: async () => currentView,
  } as unknown as GameWebResources['worldController'];
  const resources = {
    config: createGameWebConfig('preview', 'https://gateway.example.invalid'),
    worldController,
    narrativeSummaryPort: { summarize: async () => Promise.reject(new Error('unused')) },
    audioPort: { unlock: async () => undefined, stopAll: () => undefined },
    audioSettingsStore: {
      read: () => ({ enabled: true, effectsVolume: 0.7, muted: false }),
    },
    close: async () => undefined,
  } as unknown as GameWebResources;
  const session = new Act3WorldSessionModel(
    target,
    async () => ({ status: 'ready', resources }),
    async () => undefined,
  );
  return { session, timers, settleCalls: () => settleCalls };
}

describe('Act3WorldSessionModel settlement failure recovery', () => {
  it('refreshes authoritative settlement state before considering another zero-delay timer', async () => {
    const { session, timers, settleCalls } = settlementFailureSession();
    await session.boot();
    await session.load(stableId.saveSlot('slot.session.recap-commit-failure'));
    expect(timers).toHaveLength(1);

    expect(await session.settleAct()).toBe(false);

    expect(settleCalls()).toBe(1);
    expect(session.getSnapshot()).toMatchObject({
      busy: false,
      busyStage: null,
      view: { completed: true, action: { automaticAdvanceDelayMs: null } },
    });
    expect(timers).toHaveLength(0);
    await session.close();
  });
});

describe('Act3WorldSessionModel failure handling', () => {
  it('keeps an uncommitted opening recoverable and retries it without waiting for a timer', async () => {
    const ai = new RecoveringOpeningWorldAi();
    const { session } = testSession(ai);
    await session.boot();

    expect(await session.startNew()).toBe(false);
    expect(session.getSnapshot()).toMatchObject({
      phase: 'playing',
      busy: false,
      view: { paused: true, pauseReason: 'ai_failure', events: [] },
    });
    expect(ai.requests).toHaveLength(1);

    ai.available = true;
    expect(await session.retryEvolution()).toBe(true);
    expect(ai.requests).toHaveLength(2);
    expect(session.getSnapshot().view?.events).toHaveLength(1);
  });

  it('does not ask AI again when a response fails deterministic local commit', async () => {
    const ai = new AlwaysIllegalWorldAi();
    const { session, worldSavePort } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('我不会替主公写信，只先检查随行物件。')).toBe(false);
    expect(ai.requests).toHaveLength(2);
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'invalid_proposal',
    });
    expect(session.getSnapshot().view?.events.at(-1)?.beats[0]?.text).toBe(
      '我不会替主公写信，只先检查随行物件。',
    );
    expect(session.getSnapshot().message).toBe('这次回应试图做当前人物或当前现场不允许的事。');
    expect(session.getSnapshot().lastAiDiagnostic).toMatchObject({
      stage: 'local_commit',
      repairAttempted: false,
      initialIssue: expect.stringContaining('action is not allowed'),
    });

    const slotId = (await worldSavePort.listSlots())[0]!;
    const retryAi = new AlwaysIllegalWorldAi();
    const recovering = testSession(retryAi, true, worldSavePort);
    await recovering.session.boot();

    expect(await recovering.session.load(slotId)).toBe(true);
    expect(retryAi.requests).toHaveLength(0);
    expect(recovering.session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'invalid_proposal',
    });

    expect(await recovering.session.retryEvolution()).toBe(false);
    expect(retryAi.requests).toHaveLength(1);
  });
});

describe('Act3WorldSessionModel provider failure handling', () => {
  it('tells the player a connection failed without blaming their input', async () => {
    const ai = new NetworkUnavailableWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('主公，我听候吩咐。')).toBe(false);
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      interactionStage: 'awaiting_reactions',
    });
    expect(session.getSnapshot().message).toBe(
      '眼下暂时收不到人物回应；现场已经停在这里，你可以稍后重新尝试这一步。',
    );
    expect(ai.failedRequestCount).toBe(1);
  });

  it('does not misreport an unknown implementation failure as a story-rule judgment', async () => {
    const { session } = testSession(new UnexpectedFailureWorldAi());
    await session.boot();
    await session.startNew();

    expect(await session.submit('主公，接下来如何安排？')).toBe(false);
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      interactionStage: 'awaiting_reactions',
    });
    expect(session.getSnapshot().message).toBe(
      '现场处理遇到了意外问题。你的原话和已经发生的内容都已保留；可以重新尝试这一步。',
    );
  });

  it('does not overwrite a persisted AI failure with a generic player pause while closing', async () => {
    const { session, worldSavePort } = testSession(new NetworkUnavailableWorldAi());
    await session.boot();
    await session.startNew();
    expect(await session.submit('主公，我听候吩咐。')).toBe(false);
    const slotId = (await worldSavePort.listSlots())[0]!;
    expect((await worldSavePort.read(slotId))?.state.pauseReason).toBe('ai_failure');

    await session.close();

    expect((await worldSavePort.read(slotId))?.state.pauseReason).toBe('ai_failure');
  });
});
