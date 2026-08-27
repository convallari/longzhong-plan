import { describe, expect, it } from 'vitest';

import {
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';
import { responseFor } from '../runtime/support/act3-world-response';

function presenceCase() {
  const request = buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    'request.contract.world.presence',
    'liu-bei',
    '主公为何求贤？',
  );
  return { request, response: responseFor(request) };
}

describe('AI world reference versus authoritative presence', () => {
  it('permits mentioning an absent person but rejects addressing them', () => {
    const { request, response } = presenceCase();
    const mention = parseAiWorldEvolutionResponse({
      ...response,
      beats: response.beats.map((beat) =>
        beat.kind === 'dialogue'
          ? { ...beat, addressedCharacterIds: [], text: '我曾听人提起黄承彦。' }
          : beat,
      ),
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, mention)).toBe(mention);

    const addressed = parseAiWorldEvolutionResponse({
      ...mention,
      beats: mention.beats.map((beat) =>
        beat.kind === 'dialogue' ? { ...beat, addressedCharacterIds: ['huang-chengyan'] } : beat,
      ),
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, addressed)).toThrow(
      /huang-chengyan.*present IDs/i,
    );
  });

  it('rejects a stage direction that depicts a character outside authoritative presence', () => {
    const { request, response } = presenceCase();
    const depictsAbsentCharacter = parseAiWorldEvolutionResponse({
      ...response,
      beats: [
        ...response.beats,
        {
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          depictedCharacterIds: ['sun-qian'],
          text: '一名缺席人物被错误地画在马后。',
        },
      ],
    });

    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(request, depictsAbsentCharacter),
    ).toThrow(/sun-qian.*present IDs/i);
  });

  it('permits absent-person prose when the stage does not depict that person', () => {
    const { request, response } = presenceCase();
    const mentionOnly = parseAiWorldEvolutionResponse({
      ...response,
      beats: [
        ...response.beats,
        {
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          depictedCharacterIds: [request.actor.characterId],
          text: '刘备想起留在别处的孙乾，随即继续核对眼前行装。',
        },
      ],
    });

    expect(assertAiWorldEvolutionResponseMatchesRequest(request, mentionOnly)).toBe(mentionOnly);
  });
});
