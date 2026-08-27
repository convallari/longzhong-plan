import { describe, expect, it } from 'vitest';

import {
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { AcceptingWorldAi, testSession } from './support/game-web-world-session-support';

class ThreeBeatOpeningWorldAi extends AcceptingWorldAi {
  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    return super.evolveWorld(request).then((response) => ({
      ...response,
      beats: [
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          depictedCharacterIds: [],
          text: '案前一时安静下来。',
        },
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '今日便把行装备齐。',
        },
        {
          kind: 'stage_direction',
          phase: 'action_result',
          depictedCharacterIds: [stableId.character('liu-bei'), 'player'],
          text: '刘备将礼单交给随行亲卫核对。',
        },
      ],
    }));
  }
}

describe('Act3 world screenplay beat pacing', () => {
  it('reveals every typed segment as its own short presentation beat', async () => {
    const pauses: number[] = [];
    const { session } = testSession(
      new ThreeBeatOpeningWorldAi(),
      true,
      undefined,
      async (durationMs) => {
        pauses.push(durationMs);
      },
    );
    const revealedFrom: Array<number | null> = [];
    let previous = 'initial';
    session.subscribe(() => {
      const concealed = session.getSnapshot().concealedBeats;
      const current = concealed === null ? 'all' : `${concealed.eventId}:${concealed.fromIndex}`;
      if (current === previous) return;
      previous = current;
      revealedFrom.push(concealed?.fromIndex ?? null);
    });
    await session.boot();

    expect(await session.startNew()).toBe(true);
    expect(revealedFrom).toEqual([null, 1, 2, null]);
    expect(pauses).toEqual([2_000, 2_000, 2_000]);
  });
});
