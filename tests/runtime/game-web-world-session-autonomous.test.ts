import { describe, expect, it, vi } from 'vitest';

import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { canScheduleAutomaticEvolution } from '../../apps/game-web/src/world-session-automatic-evolution';
import { MemoryWorldSavePort } from '../../packages/game-runtime/src/index';
import {
  AcceptingWorldAi,
  acceptingResponse,
  testSession,
} from './support/game-web-world-session-support';

class DelayedAutonomousWorldAi extends AcceptingWorldAi {
  autonomousRequest: AiWorldEvolutionRequest | null = null;

  override evolveWorld(
    request: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse> {
    if (this.requests.length === 0 || request.playerInput !== undefined) {
      return super
        .evolveWorld(request)
        .then((response) =>
          request.visibleEvents.length === 0 ? { ...response, timeAdvanceMs: 0 } : response,
        );
    }
    this.requests.push(request);
    this.autonomousRequest = request;
    const action = request.allowedActions[0]!;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => resolve(acceptingResponse(request, action)), 50);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timeout);
          reject(new DOMException('The autonomous request was interrupted', 'AbortError'));
        },
        { once: true },
      );
    });
  }
}

describe('Act3WorldSessionModel autonomous request priority', () => {
  it('does not schedule while the play page is hidden', async () => {
    const { session } = testSession();
    await session.boot();
    await session.startNew();
    const snapshot = session.getSnapshot();

    expect(canScheduleAutomaticEvolution(snapshot, true, true, false)).toBe(false);
    expect(canScheduleAutomaticEvolution(snapshot, true, true, true)).toBe(true);
    expect(canScheduleAutomaticEvolution(snapshot, true, true, true, true)).toBe(false);
  });

  it('holds the autonomous interval while the player is composing and restarts it in full', async () => {
    vi.useFakeTimers();
    try {
      const ai = new AcceptingWorldAi();
      const { session } = testSession(
        ai,
        true,
        new MemoryWorldSavePort(),
        async () => undefined,
        true,
      );
      await session.boot();
      await session.startNew();

      session.setPlayerCompositionActive(true);
      await vi.advanceTimersByTimeAsync(25_000);
      expect(ai.requests).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(0);

      session.setPlayerCompositionActive(false);
      expect(vi.getTimerCount()).toBe(1);
      await vi.advanceTimersByTimeAsync(24_999);
      expect(ai.requests).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets player input interrupt an uncommitted autonomous request', async () => {
    const ai = new DelayedAutonomousWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    const automatic = session.tick(25_000);
    await vi.waitFor(() => expect(ai.autonomousRequest).not.toBeNull());
    expect(session.getSnapshot()).toMatchObject({ busy: true, busyStage: 'autonomous' });

    const playerText = '军师，我还在，方才正在看那两处营门。';
    const submitted = await session.submit(playerText);

    expect(submitted).toBe(true);
    await expect(automatic).resolves.toBe(false);
    expect(session.getSnapshot()).toMatchObject({ busy: false, busyStage: null, message: null });
    const playerEvent = [...(session.getSnapshot().view?.events ?? [])]
      .reverse()
      .find((event) => event.actorId === 'player');
    expect(playerEvent?.beats[0]?.text).toBe(playerText);
  });

  it('lets composition itself interrupt an uncommitted autonomous request', async () => {
    const ai = new DelayedAutonomousWorldAi();
    const { session } = testSession(ai);
    await session.boot();
    await session.startNew();

    const automatic = session.tick(25_000);
    await vi.waitFor(() => expect(ai.autonomousRequest).not.toBeNull());
    expect(session.getSnapshot().busyStage).toBe('autonomous');

    session.setPlayerCompositionActive(true);

    await expect(automatic).resolves.toBe(false);
    expect(session.getSnapshot()).toMatchObject({ busy: false, busyStage: null, message: null });
    expect(session.getSnapshot().view?.paused).toBe(false);
  });
});

describe('Act3WorldSessionModel mini-game priority', () => {
  it('holds the main story when a playable mini-game is waiting for the player', async () => {
    const { session } = testSession();
    await session.boot();
    await session.startNew();
    const snapshot = session.getSnapshot();
    const snapshotWithMiniGame = {
      ...snapshot,
      view: {
        ...snapshot.view!,
        miniGame: {
          scenarioId: 'scenario.act1.signal-drill',
          minigameId: 'tactical_lane_defense',
          hookId: 'opportunity.act1.support-breakthrough',
          title: '守住传令线',
          description: '守住传令线，给主线争取时间。',
          status: 'available' as const,
          runId: null,
          result: null,
        },
      },
    };

    expect(canScheduleAutomaticEvolution(snapshotWithMiniGame, true, true, true, false, true)).toBe(
      false,
    );
    expect(
      canScheduleAutomaticEvolution(snapshotWithMiniGame, true, true, true, false, false),
    ).toBe(true);
  });
});
