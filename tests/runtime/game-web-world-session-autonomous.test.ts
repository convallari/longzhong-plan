import { describe, expect, it, vi } from 'vitest';

import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { canScheduleAutomaticEvolution } from '../../apps/game-web/src/world-session-automatic-evolution';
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
});
