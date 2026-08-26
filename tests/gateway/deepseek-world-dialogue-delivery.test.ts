import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

describe('DeepSeek dialogue delivery', () => {
  it('keeps a short state note structured and the utterance in dialogue text', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.dialogue-delivery',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.presentation === 'dialogue',
    )!;
    const content = {
      actionTag: action.actionTag,
      scene: {
        worldActionResult: {
          status: 'success',
          before: [],
          result: [
            {
              characterDialogue: {
                speakerId: request.actor.characterId,
                addressedCharacterIds: [],
                delivery: '沉声',
                text: '隆中有一位贤才，值得亲自去请。',
              },
            },
          ],
        },
      },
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
      nextDecisionInMs: 5_000,
    };
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      beats: [
        expect.objectContaining({
          kind: 'dialogue',
          delivery: '沉声',
          text: '隆中有一位贤才，值得亲自去请。',
        }),
      ],
    });
  });
});
