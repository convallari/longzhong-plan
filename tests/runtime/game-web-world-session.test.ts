import { describe, expect, it, vi } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type SaveSlotId,
  type WorldAiPort,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort, createAct3WorldRuntime } from '../../packages/game-runtime/src/index';
import {
  AcceptingWorldAi,
  acceptingResponse,
  testSession,
} from './support/game-web-world-session-support';

function lastPlayerEvent<T extends { readonly actorId: string }>(events: readonly T[]) {
  return [...events].reverse().find((event) => event.actorId === 'player');
}

class InterjectingWorldAi extends AcceptingWorldAi {
  override arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    const zhangFei = request.candidates.find((candidate) => candidate.characterId === 'zhang-fei')!;
    const liuBei = request.candidates.find((candidate) => candidate.characterId === 'liu-bei')!;
    return Promise.resolve({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [
        { actorId: zhangFei.characterId, role: 'interjector', reason: 'protective_reaction' },
        { actorId: liuBei.characterId, role: 'primary', reason: 'addressed' },
      ],
    });
  }

  override async evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    const response = await super.evolveWorld(request);
    const zhangFei = request.supportingActors?.find(
      (supporting) => supporting.actor.characterId === 'zhang-fei',
    );
    if (zhangFei === undefined) return response;
    return {
      ...response,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: zhangFei.actor.characterId,
          addressedCharacterIds: [request.actor.characterId],
          text: '俺听不得这句话。',
        },
        ...response.beats,
      ],
      supportingActorUpdates: [
        {
          actorId: zhangFei.actor.characterId,
          interactionObligationResolution: null,
          evidence: [],
          beliefUpdates: [],
          knowledgeUpdates: [],
          intentionUpdates: [],
          commitmentUpdates: [],
          matterUpdates: [],
          relationshipAttitudeUpdate: null,
          emotionalState: zhangFei.actor.emotionalState,
        },
        ...(response.supportingActorUpdates ?? []),
      ],
    };
  }
}

class MovingPrimaryWorldAi extends AcceptingWorldAi {
  override arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    return super.arbitrateScene(request).then((response) => ({ ...response, speechAct: 'action' }));
  }

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.turnMode !== 'player_reply') return super.evolveWorld(request);
    this.requests.push(request);
    const action = request.allowedActions.find((candidate) => candidate.kind === 'move')!;
    return Promise.resolve(acceptingResponse(request, action));
  }
}

class RelayingWorldAi extends AcceptingWorldAi {
  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.turnMode === 'story_advance') return super.evolveWorld(request);
    this.requests.push(request);
    return Promise.resolve({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: request.allowedActions[0]!.actionTag,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds:
            request.turnMode === 'npc_reply' ? [] : [stableId.character('zhang-fei')],
          text:
            request.turnMode === 'npc_reply'
              ? '方才有个樵夫从东边山道过去，我没见着先生。'
              : '翼德，你方才可看见有人从山道经过？',
        },
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text:
            request.turnMode === 'npc_reply'
              ? '张飞朝东边山道一指，把自己见到的情形说清。'
              : '刘备转向张飞，停下来等他回答。',
        },
      ],
      responseRequiredFromCharacterIds:
        request.turnMode === 'npc_reply' ? [] : [stableId.character('zhang-fei')],
      interactionObligationKind: request.turnMode === 'npc_reply' ? null : 'answer',
      interactionObligationResolution: request.turnMode === 'npc_reply' ? 'answered' : null,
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
      completedActionTag: null,
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    });
  }
}

class ReconsideringSilentWorldAi extends AcceptingWorldAi {
  arbitrationCalls = 0;
  rejectSceneAction = true;

  override arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    this.arbitrationCalls += 1;
    if (this.arbitrationCalls === 1) {
      return Promise.resolve({
        contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        speechAct: 'statement',
        responseNeed: 'none',
        sceneContinuation: 'hold',
        continuationEventId: null,
        silenceReason: 'no_social_response_warranted',
        turns: [],
      });
    }
    return super.arbitrateScene(request);
  }

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (
      this.rejectSceneAction &&
      request.playerInput === undefined &&
      request.allowedActions.some(
        (action) => action.actionTag === 'world-action.act3.advance-story',
      )
    ) {
      return Promise.reject(new TypeError('World proposal is invalid'));
    }
    return super.evolveWorld(request);
  }
}

class DeferredWorldAi implements WorldAiPort {
  private resolveResponse: ((response: AiWorldEvolutionResponse) => void) | null = null;
  request: AiWorldEvolutionRequest | null = null;

  arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    return new AcceptingWorldAi().arbitrateScene(request);
  }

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

class ZeroTimeOpeningWorldAi extends AcceptingWorldAi {
  override async evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    const response = await super.evolveWorld(request);
    return request.visibleEvents.length === 0 ? { ...response, timeAdvanceMs: 0 } : response;
  }
}

class CoexistingWorldSavePort extends MemoryWorldSavePort {
  readonly incompatible = new Set<SaveSlotId>();

  listIncompatibleSlots(): Promise<readonly SaveSlotId[]> {
    return Promise.resolve([...this.incompatible]);
  }

  deleteIncompatible(slotId: SaveSlotId): Promise<void> {
    this.incompatible.delete(slotId);
    return Promise.resolve();
  }
}

describe('Act3WorldSessionModel', () => {
  it('routes current and incompatible duplicate slot IDs to isolated deletion paths', async () => {
    const worldSavePort = new CoexistingWorldSavePort();
    const slotId = stableId.saveSlot('slot.world.shared-delete-id');
    const runtime = createAct3WorldRuntime({
      savePort: worldSavePort,
      clock: { nowMs: () => 100 },
    });
    await runtime.startNew(slotId);
    worldSavePort.incompatible.add(slotId);
    const { session } = testSession(new AcceptingWorldAi(), true, worldSavePort);
    await session.boot();

    expect(
      session
        .getSnapshot()
        .slots.map(({ kind }) => kind)
        .sort(),
    ).toEqual(['old-world', 'world-v7']);
    expect(await session.deleteSlot({ kind: 'old-world', slotId })).toBe(true);
    expect(await worldSavePort.read(slotId)).not.toBeNull();
    expect(worldSavePort.incompatible.has(slotId)).toBe(false);

    worldSavePort.incompatible.add(slotId);
    expect(await session.deleteSlot({ kind: 'world-v7', slotId })).toBe(true);
    expect(await worldSavePort.read(slotId)).toBeNull();
    expect(worldSavePort.incompatible.has(slotId)).toBe(true);
  });
});

describe('Act3WorldSessionModel world play', () => {
  it('does not create or load a third-act world without a real AI gateway', async () => {
    const { session, worldSavePort } = testSession(new AcceptingWorldAi(), false);
    await session.boot();

    expect(session.getSnapshot()).toMatchObject({
      phase: 'directory',
      aiMode: 'disabled',
      debugEnabled: false,
    });
    expect(await session.startNew()).toBe(false);
    expect(await worldSavePort.listSlots()).toEqual([]);
    expect(session.getSnapshot().message).toMatch(/真实 AI|真实AI/u);
  });

  it('renders the player words and the resulting reaction in one append-only现场记录', async () => {
    const { session, worldSavePort } = testSession();
    await session.boot();
    await session.startNew();
    const playerText = '我先问路上的泥泞，再同主公商量该带哪些物件。';

    const submitted = await session.submit(playerText);
    if (!submitted) throw new Error(`submission failed: ${session.getSnapshot().message}`);

    const events = session.getSnapshot().view?.events ?? [];
    expect(events.slice(-2).map((event) => event.beats[0]?.text)).toEqual([
      playerText,
      expect.stringContaining(playerText.slice(0, 20)),
    ]);
    const slotId = (await worldSavePort.listSlots())[0]!;
    expect(JSON.stringify(await worldSavePort.read(slotId))).toContain(playerText);
    expect(
      session
        .getSnapshot()
        .view?.relationships.find((relationship) => relationship.characterId === 'liu-bei'),
    ).toMatchObject({
      attitude: '愿意听取',
      recentEvidence: [{ summary: '玩家主动表达了当前判断' }],
    });
  });

  it('publishes the exact player words before waiting for the real AI response', async () => {
    const ai = new DeferredWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    const start = session.startNew();
    await vi.waitFor(() => expect(ai.request).not.toBeNull());
    expect(session.getSnapshot()).toMatchObject({ phase: 'playing', busy: true });
    ai.resolve();
    await start;

    const submission = session.submit('哈哈');
    await vi.waitFor(() => expect(ai.request?.playerInput).toBe('哈哈'));

    expect(session.getSnapshot()).toMatchObject({ busy: true });
    expect(session.getSnapshot().view?.events.at(-1)).toMatchObject({
      actorId: 'player',
      beats: [expect.objectContaining({ text: '哈哈' })],
    });

    ai.resolve();
    await expect(submission).resolves.toBe(true);
    expect(ai.request).toBeNull();
  });

  it('keeps an explicit action as an observable action through save, projection, and AI context', async () => {
    const ai = new AcceptingWorldAi();
    const { session, worldSavePort } = testSession(ai);
    await session.boot();
    await session.startNew();

    const playerText = '我俯身摸一摸车辙里的湿泥。';
    expect(await session.submit(playerText, 'action')).toBe(true);
    expect(ai.requests.at(-1)?.visibleEvents.at(-1)?.kind).toBe('player_action');
    const playerEvent = lastPlayerEvent(session.getSnapshot().view?.events ?? []);
    expect(playerEvent?.beats[0]).toMatchObject({ lineKind: 'narration', speakerName: null });
    const slotId = (await worldSavePort.listSlots())[0]!;
    const savedEvents = (await worldSavePort.read(slotId))?.state.eventLog ?? [];
    expect(lastPlayerEvent(savedEvents)?.kind).toBe('player_action');
  });
});

describe('Act3WorldSessionModel narrative continuation', () => {
  it('lets an observer interject and the addressed actor respond in one micro-scene', async () => {
    const ai = new InterjectingWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('刘备不过如此。')).toBe(true);

    expect(session.getSnapshot().view?.events.slice(-2)).toMatchObject([
      { actorId: 'player', kind: 'player' },
      {
        actorId: 'liu-bei',
        kind: 'character',
        beats: [
          expect.objectContaining({ lineKind: 'dialogue', speakerName: '张飞' }),
          expect.objectContaining({ lineKind: 'dialogue', speakerName: '刘备' }),
          expect.objectContaining({ lineKind: 'narration' }),
        ],
      },
    ]);
    expect(ai.requests.slice(-1).map((request) => request.turnMode)).toEqual(['player_reply']);
    expect(ai.requests.at(-1)?.requiredSceneSpeakerIds).toEqual(['liu-bei']);
  });

  it('counts an authorized primary movement as the single scene action', async () => {
    const ai = new MovingPrimaryWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('我先沿路查看泥泞，再赶往隆中。', 'action')).toBe(true);

    expect(session.getSnapshot().view).toMatchObject({
      interactionStage: null,
      location: { locationId: 'location.act3.longzhong-road' },
    });
    expect(ai.requests.slice(-1).map((request) => request.turnMode)).toEqual(['player_reply']);
    expect(
      session
        .getSnapshot()
        .view?.events.slice(-2)
        .map((event) => event.actorId),
    ).toEqual(['player', 'liu-bei']);
  });

  it('finishes a public NPC-to-NPC question before advancing the scene', async () => {
    const ai = new RelayingWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.submit('主公，不如问问身边的人。')).toBe(true);

    expect(ai.requests.slice(-3).map((item) => item.turnMode)).toEqual([
      'player_reply',
      'npc_reply',
      'story_advance',
    ]);
    const followupRequest = ai.requests.at(-2)!;
    expect(followupRequest.replyToEvent).toMatchObject({ actorId: 'liu-bei' });
    expect(followupRequest.playerInput).toBeUndefined();
    expect(followupRequest.allowedActions.map((action) => action.actionTag)).toContain(
      'world-action.act3.respond-to-character',
    );
    expect(
      session
        .getSnapshot()
        .view?.events.slice(-4)
        .map((event) => event.actorId),
    ).toEqual(['player', 'liu-bei', 'zhang-fei', 'liu-bei']);
  });
});

describe('Act3WorldSessionModel interrupted beat recovery', () => {
  it('waits for an explicit player click after reload, then resumes the saved stage', async () => {
    const worldSavePort = new MemoryWorldSavePort();
    const runtime = createAct3WorldRuntime({
      savePort: worldSavePort,
      clock: { nowMs: () => 100 },
    });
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

    const { session } = testSession(new AcceptingWorldAi(), true, worldSavePort);
    await session.boot();
    expect(await session.load(slotId)).toBe(true);
    expect(session.getSnapshot().view?.interactionStage).toBe('awaiting_reactions');

    expect(await session.retryEvolution()).toBe(true);
    expect(session.getSnapshot().view?.interactionStage).toBeNull();
    expect(
      session.getSnapshot().view?.events.filter((event) => event.actorId === 'player'),
    ).toHaveLength(1);
  });

  it('reconsiders a previously silent arbitration after its scene action fails', async () => {
    const ai = new ReconsideringSilentWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();
    await session.tick(45_000);

    expect(await session.submit('我们现在该如何处置？')).toBe(false);
    expect(session.getSnapshot().view).toMatchObject({
      paused: true,
      interactionStage: 'awaiting_scene_action',
    });

    ai.rejectSceneAction = false;
    expect(await session.retryEvolution()).toBe(true);
    expect(ai.arbitrationCalls).toBe(2);
    expect(session.getSnapshot().view?.interactionStage).toBeNull();
    expect(
      session.getSnapshot().view?.events.filter((event) => event.actorId === 'player'),
    ).toHaveLength(1);
    expect(
      session
        .getSnapshot()
        .view?.events.some((event) => event.actorId === 'liu-bei' && event.kind === 'character'),
    ).toBe(true);
  });
});

describe('Act3WorldSessionModel direct narrative controls', () => {
  it('requests and displays the opening scene as soon as a new act is visible', async () => {
    const ai = new AcceptingWorldAi();
    const { session } = testSession(ai);
    await session.boot();

    expect(await session.startNew()).toBe(true);

    expect(ai.requests).toHaveLength(1);
    expect(session.getSnapshot().view?.events).toHaveLength(1);
    expect(session.getSnapshot()).toMatchObject({ phase: 'playing', busy: false });
  });

  it('advances when the autonomous scheduler supplies one complete interval', async () => {
    const ai = new ZeroTimeOpeningWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    expect(await session.tick(45_000)).toBe(true);

    expect(ai.requests).toHaveLength(2);
    expect(session.getSnapshot().view?.events).toHaveLength(2);
  });

  it('runs the autonomous interval without a player-facing continue action', async () => {
    vi.useFakeTimers();
    const ai = new ZeroTimeOpeningWorldAi();
    const { session } = testSession(
      ai,
      true,
      new MemoryWorldSavePort(),
      async () => undefined,
      true,
    );
    try {
      await session.boot();
      await session.startNew();

      await vi.advanceTimersByTimeAsync(44_999);
      expect(ai.requests).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      await vi.waitFor(() => expect(ai.requests).toHaveLength(2));
    } finally {
      await session.close();
      vi.useRealTimers();
    }
  });

  it('commits an explicitly addressed reply in strict revision order', async () => {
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
    expect(await session.tick(45_000)).toBe(true);
    const activeRevision = session.getSnapshot().view!.revision;

    expect(await session.pause()).toBe(true);
    expect(await session.tick(50_000)).toBe(false);
    expect(session.getSnapshot().view?.revision).toBe(activeRevision);
    expect(await session.resume()).toBe(true);
    expect(await session.returnToDirectory()).toBe(true);
    expect(session.getSnapshot()).toMatchObject({ phase: 'directory', view: null });
  });
});
