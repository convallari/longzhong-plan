import { expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { parseAiWorldEvolutionRequest } from '../../packages/contracts/src/index';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function providerResponse(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function neutralSupportingUpdate(actorId: string, emotionalState: string) {
  return {
    actorId,
    interactionObligationResolution: null,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
  };
}

it('names every required speaker when repairing an incomplete multi-character result', async () => {
  const base = buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    'request.deepseek.world.required-speaker-repair',
    'liu-bei',
  );
  const action = base.allowedActions.find(
    (candidate) =>
      candidate.allowedLocationIds.length === 0 && candidate.presentation === 'stage_direction',
  )!;
  const supporting = base.supportingActors?.[0];
  if (supporting === undefined) throw new Error('Expected one approved supporting actor');
  const request = parseAiWorldEvolutionRequest({
    ...base,
    requiredSceneSpeakerIds: [base.actor.characterId, supporting.actor.characterId],
  });
  const supportingDialogue = {
    characterDialogue: {
      speakerId: supporting.actor.characterId,
      addressedCharacterIds: [base.actor.characterId],
      text: '我已听明白了。',
    },
  };
  const common = {
    actionTag: action.actionTag,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: base.actor.emotionalState,
    destinationLocationId: null,
  };
  const supportingActorUpdates = [
    neutralSupportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState),
  ];
  const depictedIds = request.presentCharacters.map(({ characterId }) => characterId);
  const fetcher = vi.fn(async (...args: Parameters<typeof fetch>) => {
    void args;
    const screenplay = [
      { stageDirection: { depictedCharacterIds: depictedIds, text: '军令传达后，众人各自领命。' } },
      ...(fetcher.mock.calls.length === 1
        ? []
        : [
            {
              characterDialogue: {
                speakerId: base.actor.characterId,
                addressedCharacterIds: [supporting.actor.characterId],
                text: '军令已经传到，依令执行。',
              },
            },
          ]),
      supportingDialogue,
    ];
    return providerResponse({
      ...common,
      scene: { worldActionResult: { status: 'success', before: [], result: screenplay } },
      supportingActorUpdates,
    });
  });
  const provider = createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });

  await provider.evolveWorld(request, new AbortController().signal);

  const body = JSON.parse(String(fetcher.mock.calls[1]![1]!.body)) as {
    messages: readonly { readonly content: string }[];
  };
  const repairPrompt = body.messages.at(-1)?.content ?? '';
  expect(repairPrompt).toContain(
    `requiredSceneSpeakerIds=[${base.actor.characterId},${supporting.actor.characterId}]`,
  );
  expect(fetcher).toHaveBeenCalledTimes(2);
});
