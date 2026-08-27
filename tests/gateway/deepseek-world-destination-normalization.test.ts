import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

describe('DeepSeek current-location normalization', () => {
  it('treats a provider destination equal to the current location as no movement', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.same-location',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const requiredSceneSpeakerIds = request.requiredSceneSpeakerIds ?? [];
    const requiredDialogues = requiredSceneSpeakerIds.map((speakerId) => ({
      characterDialogue: {
        speakerId,
        addressedCharacterIds: [],
        text: '眼前情形已经核对清楚。',
      },
    }));
    const actorClose =
      requiredSceneSpeakerIds.at(-1) === request.actor.characterId
        ? []
        : [
            {
              characterDialogue: {
                speakerId: request.actor.characterId,
                addressedCharacterIds: [],
                text: '便依眼前情形继续处置。',
              },
            },
          ];
    const fetcher = vi.fn(async () =>
      response({
        actionTag: action.actionTag,
        scene: {
          worldActionResult: {
            status: 'success',
            before: [],
            result: [
              {
                stageDirection: {
                  depictedCharacterIds: request.presentCharacters.map(
                    (character) => character.characterId,
                  ),
                  text: '众人仍在原处核对眼前情形。',
                },
              },
              ...requiredDialogues,
              ...actorClose,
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
        destinationLocationId: request.actor.locationId,
      }),
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({ destinationLocationId: null });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
