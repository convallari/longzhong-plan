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

function proposal(actionTag: string, emotionalState: string) {
  return {
    actionTag,
    publicText: '刘备核对了随行准备。',
    observableAction: '他把礼单收回袖中。',
    addressedCharacterIds: [],
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    goalUpdate: null,
    emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 5_000,
  };
}

describe('DeepSeek world provider', () => {
  it('sends only the constrained world request and returns a validated proposal', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.1',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return response(proposal(action.actionTag, request.actor.emotionalState));
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = await provider.evolveWorld(request, new AbortController().signal);

    expect(result).toMatchObject({ actionTag: action.actionTag });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const init = fetcher.mock.calls[0]![1]!;
    expect(String(init.body)).toContain('每次只生成当前actor的一个连续回合');
    expect(String(init.body)).toContain('不得复述visibleEvents中已经说过的计划或动作');
    expect(String(init.body)).toContain('笑声、语气词或含义不明的短句');
    expect(String(init.body)).toContain('刘备帐下没有留名的亲卫');
    expect(String(init.body)).toContain('story_advance');
    expect(String(init.body)).toContain('publicText只写说出口的话');
    expect(String(init.body)).toContain('requiredOutcome');
    expect(String(init.body)).not.toContain('意图分类器');
  });

  it('repairs one contract-invalid model response instead of substituting a template', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.2',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({ ...proposal('illegal.action', '异常') }))
      .mockResolvedValueOnce(response(proposal(action.actionTag, request.actor.emotionalState)));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      actionTag: action.actionTag,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek world provider language safety', () => {
  it('repairs an out-of-world player label instead of accepting development language', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.3',
      'liu-bei',
      '哈哈',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
    )!;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState),
          observableAction: '刘备看向玩家。',
        }),
      )
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState),
          observableAction: '刘备看向你。',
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
    ).resolves.toMatchObject({
      observableAction: '刘备看向你。',
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
