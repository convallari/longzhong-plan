import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { parseAiWorldEvolutionResponse } from '../../packages/contracts/src/index';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function upstreamResponse(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function proposal(actionTag: string, emotionalState: string, screenplay: readonly unknown[]) {
  return {
    actionTag,
    scene: {
      worldActionResult: {
        status: 'success',
        before: [],
        result: screenplay,
      },
    },
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
  };
}

function characterDialogue(
  speakerId: string,
  addressedCharacterIds: readonly string[],
  text: string,
) {
  return {
    characterDialogue: {
      speakerId,
      addressedCharacterIds,
      text,
    },
  };
}

describe('DeepSeek multi-character stop', () => {
  it('accepts an approved supporting actor close without a repair call', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.scene-stop',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    );
    const supporting = request.supportingActors?.[0];
    if (action === undefined || supporting === undefined) {
      throw new Error('Expected one action and one supporting actor');
    }
    const opening = {
      stageDirection: {
        depictedCharacterIds: [request.actor.characterId, supporting.actor.characterId],
        text: '众人查看阵前旗号。',
      },
    };
    const closedBySupportingActor = [
      opening,
      characterDialogue(
        request.actor.characterId,
        [supporting.actor.characterId],
        '轻兵虽动，中军未移。',
      ),
      characterDialogue(
        supporting.actor.characterId,
        [request.actor.characterId],
        '我已验过营门，先遣轻骑核验主力去向。',
      ),
    ];
    const supportingActorUpdates = [
      {
        actorId: supporting.actor.characterId,
        interactionObligationResolution: null,
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
        emotionalState: supporting.actor.emotionalState,
      },
    ];
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return upstreamResponse({
        ...proposal(action.actionTag, request.actor.emotionalState, closedBySupportingActor),
        supportingActorUpdates,
      });
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = parseAiWorldEvolutionResponse(
      await provider.evolveWorld(request, new AbortController().signal),
    );

    expect(result.beats.at(-1)).toMatchObject({ speakerId: supporting.actor.characterId });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]![1]!.body)).not.toContain('主责人物负责收束');
  });
});

describe('DeepSeek closed multi-character screenplay', () => {
  it('keeps free narration and ordered approved dialogue when the primary actor closes', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.closed-multi-scene',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    );
    const supporting = request.supportingActors?.[0];
    if (action === undefined || supporting === undefined) {
      throw new Error('Expected one action and one supporting actor');
    }
    const screenplay = [
      {
        stageDirection: {
          depictedCharacterIds: [request.actor.characterId, supporting.actor.characterId],
          text: '众人转向阵门核验旗号。',
        },
      },
      characterDialogue(request.actor.characterId, [supporting.actor.characterId], '末将请命。'),
      characterDialogue(supporting.actor.characterId, [request.actor.characterId], '我来指引。'),
      characterDialogue(request.actor.characterId, [supporting.actor.characterId], '依旗号同行。'),
    ];
    const fetcher = vi.fn(async () =>
      upstreamResponse({
        ...proposal(action.actionTag, request.actor.emotionalState, screenplay),
        supportingActorUpdates: [
          {
            actorId: supporting.actor.characterId,
            interactionObligationResolution: null,
            evidence: [],
            beliefUpdates: [],
            knowledgeUpdates: [],
            intentionUpdates: [],
            commitmentUpdates: [],
            matterUpdates: [],
            relationshipAttitudeUpdate: null,
            emotionalState: supporting.actor.emotionalState,
          },
        ],
      }),
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = parseAiWorldEvolutionResponse(
      await provider.evolveWorld(request, new AbortController().signal),
    );

    expect(result.beats.map((beat) => beat.kind)).toEqual([
      'stage_direction',
      'dialogue',
      'dialogue',
      'dialogue',
    ]);
    expect(result.beats[0]?.text).toContain('核验旗号');
    expect(result.beats.at(-1)).toMatchObject({ speakerId: request.actor.characterId });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
