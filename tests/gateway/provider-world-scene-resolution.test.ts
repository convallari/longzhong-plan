import { describe, expect, it } from 'vitest';

import { normalizeProviderWorldScene } from '../../apps/ai-gateway/src/world-screenplay';
import { stableId } from '../../packages/contracts/src/index';

const xuShuId = stableId.character('xu-shu');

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
          result: [
            {
              stageDirection: {
                text: '中军号令传出，原本不动的重兵终于开始换位。',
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
        { kind: 'dialogue', phase: 'current_scene' },
        { kind: 'stage_direction', phase: 'action_result' },
      ],
    });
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
