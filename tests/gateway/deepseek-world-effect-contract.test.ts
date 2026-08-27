import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { worldEffectContractRepairInstruction } from '../../apps/ai-gateway/src/world-effect-contract';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  recordCampaignPlayerInput,
} from '../../packages/game-domain/src/index';

function providerResponse(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function playerActionRequest() {
  const recorded = recordCampaignPlayerInput(
    createCampaignWorldInitialState(),
    'command.deepseek.effect-contract',
    '近前细看',
    'player_action',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.deepseek.effect-contract.arbitration',
  );
  const arbitrated = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'action',
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
  });
  return buildCampaignWorldEvolutionRequest(
    arbitrated,
    'request.deepseek.effect-contract.world',
    'xu-shu',
    '近前细看',
  );
}

function proposal(
  actionTag: string,
  emotionalState: string,
  beliefUpdates: readonly Record<string, unknown>[],
) {
  return {
    actionTag,
    scene: {
      playerActionResult: {
        status: 'partial',
        result: [
          {
            stageDirection: {
              depictedCharacterIds: ['player'],
              text: '你近前查看营门，只能确认轻兵仍在轮换，暂时不足以断定主力所在。',
            },
          },
          {
            characterDialogue: {
              speakerId: 'xu-shu',
              addressedCharacterIds: ['player'],
              text: '先记下亲眼所见，尚不可据此断言。',
            },
          },
        ],
      },
    },
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates,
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

function provider(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });
}

describe('DeepSeek world effect contract guidance', () => {
  it('repairs the real nested belief shape using the exact public contract', async () => {
    const request = playerActionRequest();
    const action = request.allowedActions[0]!;
    expect(request.allowedEffects).toContain('belief');
    let initialPrompt = '';
    let repairPrompt = '';
    const fetcher = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        messages: readonly { readonly role: string; readonly content: string }[];
      };
      if (fetcher.mock.calls.length === 1) {
        initialPrompt = body.messages[0]?.content ?? '';
        return providerResponse(
          proposal(action.actionTag, request.actor.emotionalState, [
            {
              beliefId: 'belief.xu-shu.current-gate-clue',
              content: '当前观察仍不足以确认主力所在。',
              basis: '亲卫近前查看营门。',
              confidence: 'tentative',
            },
          ]),
        );
      }
      repairPrompt = body.messages.at(-1)?.content ?? '';
      return providerResponse(
        proposal(action.actionTag, request.actor.emotionalState, [
          {
            beliefId: 'belief.xu-shu.current-gate-clue',
            proposition: '当前观察仍不足以确认主力所在。',
            confidence: 55,
            evidenceKind: 'supports',
          },
        ]),
      );
    });

    const result = parseAiWorldEvolutionResponse(
      await provider(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(initialPrompt).toContain('beliefUpdates');
    expect(initialPrompt).toContain('beliefId');
    expect(initialPrompt).toContain('proposition');
    expect(initialPrompt).toContain('confidence:<0-100整数>');
    expect(initialPrompt).toContain('evidenceKind:<supports|contradicts>');
    expect(repairPrompt).toContain('AiWorldEvolutionResponse.beliefUpdates[0]');
    expect(repairPrompt).toContain('beliefUpdates每项只能是');
    expect(repairPrompt).toContain('proposition');
    expect(result.beliefUpdates).toEqual([
      {
        beliefId: 'belief.xu-shu.current-gate-clue',
        proposition: '当前观察仍不足以确认主力所在。',
        confidence: 55,
        evidenceKind: 'supports',
      },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek world effect contract coverage', () => {
  it('describes every state collection while allowing all optional effects to stay empty', async () => {
    const request = playerActionRequest();
    const action = request.allowedActions[0]!;
    let initialPrompt = '';
    const fetcher = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        messages: readonly { readonly content: string }[];
      };
      initialPrompt = body.messages[0]?.content ?? '';
      return providerResponse(proposal(action.actionTag, request.actor.emotionalState, []));
    });

    await expect(
      provider(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
    });
    for (const collection of [
      'evidence',
      'beliefUpdates',
      'knowledgeUpdates',
      'intentionUpdates',
      'commitmentUpdates',
      'matterUpdates',
    ]) {
      expect(initialPrompt).toContain(`${collection}每项`);
    }
    expect(initialPrompt).toContain('sourceKind:<inherited|observed|reported>');
    expect(initialPrompt).toContain('madeToCharacterId:<人物稳定ID|player>');
    expect(initialPrompt).toContain('playerVisible:<true|false>');
    expect(initialPrompt).toContain('转换既有状态{targetId:<稳定ID>');
    expect(initialPrompt).toContain('没有合法变化时对应数组必须返回[]');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('uses the stable error path to show only the failing collection shape', () => {
    const instruction = worldEffectContractRepairInstruction(
      'AiWorldEvolutionResponse.supportingActorUpdates[1].matterUpdates[0] contains unknown fields',
    );

    expect(instruction).toContain('matterUpdates每项只能是');
    expect(instruction).toContain('playerVisible:<true|false>');
    expect(instruction).not.toContain('beliefUpdates每项只能是');
    expect(instruction).not.toContain('unknown fields');
  });
});
