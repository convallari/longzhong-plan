import { describe, expect, it } from 'vitest';

import { normalizeProviderWorldScene } from '../../apps/ai-gateway/src/world-screenplay';
import { stableId } from '../../packages/contracts/src/index';

const xuShuId = stableId.character('xu-shu');

function stageDirection(depictedCharacterIds: readonly string[], text: string) {
  return { stageDirection: { depictedCharacterIds, text } };
}

describe('provider world scene resolution', () => {
  it('derives current-scene phases from one scene-response slot', () => {
    const result = normalizeProviderWorldScene(
      {
        sceneResponse: {
          status: 'refused',
          screenplay: [
            {
              characterDialogue: {
                speakerId: 'xu-shu',
                addressedCharacterIds: ['player'],
                text: '军情未明，我不能赞同此刻强攻。',
              },
            },
          ],
        },
      },
      [xuShuId],
    );

    expect(result).toMatchObject({
      resolution: { kind: 'scene_response', status: 'refused' },
      beats: [{ kind: 'dialogue', phase: 'current_scene', speakerId: 'xu-shu' }],
    });
  });

  it('keeps action preparation and visible results in separate structural slots', () => {
    const result = normalizeProviderWorldScene(
      {
        worldActionResult: {
          status: 'success',
          before: [
            {
              characterDialogue: {
                speakerId: 'xu-shu',
                addressedCharacterIds: [],
                text: '且看旗号变化。',
              },
            },
          ],
          result: [stageDirection([], '中军号令传出，原本不动的重兵终于开始换位。')],
        },
      },
      [xuShuId],
    );

    expect(result).toMatchObject({
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        { kind: 'dialogue', phase: 'current_scene' },
        { kind: 'stage_direction', phase: 'action_result' },
      ],
    });
  });
});

describe('provider world action singleton normalization', () => {
  it('canonicalizes a single structured provider screenplay item', () => {
    const result = normalizeProviderWorldScene(
      {
        worldActionResult: {
          status: 'success',
          before: stageDirection(['xu-shu'], '徐庶勒住马缰，重新审视未动的中军大旗。'),
          result: [
            stageDirection(['xu-shu'], '他抬鞭指向中军所在。'),
            {
              characterDialogue: {
                speakerId: 'xu-shu',
                addressedCharacterIds: ['player'],
                text: '轻兵虽已换位，主力尚未显露；眼下只能确认这层虚实。',
              },
            },
          ],
        },
      },
      [xuShuId],
    );

    expect(result).toMatchObject({
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        { kind: 'stage_direction', phase: 'current_scene' },
        { kind: 'stage_direction', phase: 'action_result' },
        { kind: 'dialogue', phase: 'action_result', speakerId: 'xu-shu' },
      ],
    });
  });

  it('rejects a text-only screenplay object that cannot declare depicted characters', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          worldActionResult: {
            status: 'success',
            before: [{ text: '徐庶勒住马缰，重新审视未动的中军大旗。' }],
            result: [
              {
                characterDialogue: {
                  speakerId: 'xu-shu',
                  addressedCharacterIds: ['player'],
                  text: '轻兵虽已换位，主力尚未显露。',
                },
              },
            ],
          },
        },
        [xuShuId],
      ),
    ).toThrow('must contain exactly one semantic slot');
  });

  it('canonicalizes a blank optional before screenplay as no current-scene beats', () => {
    const result = normalizeProviderWorldScene(
      {
        worldActionResult: {
          status: 'success',
          before: '   ',
          result: [stageDirection(['xu-shu'], '徐庶策马向前，重新观察两处营门。')],
        },
      },
      [xuShuId],
    );

    expect(result.beats).toEqual([
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: ['xu-shu'],
        text: '徐庶策马向前，重新观察两处营门。',
      },
    ]);
  });
});

describe('provider world scene singleton normalization', () => {
  it('canonicalizes single screenplay items in the other mutually exclusive scene slots', () => {
    const sceneResponse = normalizeProviderWorldScene(
      {
        sceneResponse: {
          status: 'needs_clarification',
          screenplay: {
            characterDialogue: {
              speakerId: 'xu-shu',
              addressedCharacterIds: ['player'],
              text: '你要核验的是旗号、车辙，还是营门？',
            },
          },
        },
      },
      [xuShuId],
    );
    const playerActionResult = normalizeProviderWorldScene(
      {
        playerActionResult: {
          status: 'blocked',
          result: stageDirection(['player'], '你刚靠近阵前，便被交错巡骑逼回原处。'),
        },
      },
      [xuShuId],
    );

    expect(sceneResponse.beats).toMatchObject([
      { kind: 'dialogue', phase: 'current_scene', speakerId: 'xu-shu' },
    ]);
    expect(playerActionResult.beats).toMatchObject([
      { kind: 'stage_direction', phase: 'action_result' },
    ]);
  });

  it('rejects an action-result slot without a visible result beat', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          worldActionResult: {
            status: 'failed',
            before: [],
            result: [],
          },
        },
        [xuShuId],
      ),
    ).toThrow('must contain at least one visible result beat');
  });
});

describe('provider world scene normalization boundaries', () => {
  it('still rejects an unrecognized text container instead of guessing its meaning', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          sceneResponse: {
            status: 'success',
            screenplay: { content: '这不是一个带稳定语义槽的剧本项。' },
          },
        },
        [xuShuId],
      ),
    ).toThrow('must contain exactly one semantic slot');
  });

  it('still rejects a text-only object carrying extra ambiguous fields', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          sceneResponse: {
            status: 'success',
            screenplay: { text: '且慢。', speakerId: 'xu-shu' },
          },
        },
        [xuShuId],
      ),
    ).toThrow('must contain exactly one semantic slot');
  });

  it('still rejects non-text primitives instead of inventing a screenplay meaning', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          sceneResponse: {
            status: 'success',
            screenplay: 42,
          },
        },
        [xuShuId],
      ),
    ).toThrow('must be an object');
  });

  it('still rejects a blank required action result instead of inventing a visible beat', () => {
    expect(() =>
      normalizeProviderWorldScene(
        {
          worldActionResult: {
            status: 'success',
            before: [],
            result: '',
          },
        },
        [xuShuId],
      ),
    ).toThrow('must be an object');
  });
});
