import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { ProviderFailure } from '../../apps/ai-gateway/src/provider-failure';
import {
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function proposal(actionTag: string, emotionalState: string, presentation = 'stage_direction') {
  return {
    actionTag,
    beats:
      presentation === 'dialogue'
        ? [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: 'liu-bei',
              addressedCharacterIds: [],
              text: '随行准备已经核对。',
            },
          ]
        : [
            { kind: 'stage_direction', phase: 'current_scene', text: '刘备核对了随行准备。' },
            { kind: 'stage_direction', phase: 'current_scene', text: '他把礼单收回袖中。' },
          ],
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
    completedActionTag: null,
    nextDecisionInMs: 5_000,
  };
}

describe('DeepSeek world provider', () => {
  it('uses a separate public-only scene arbitration prompt', async () => {
    const state = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.deepseek.arbitration.1',
      '刘备不过如此。',
    );
    const request = buildAct3SceneArbitrationRequest(state, 'request.deepseek.arbitration.1');
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return response({
        speechAct: 'statement',
        responseNeed: 'optional',
        continuationEventId: null,
        silenceReason: null,
        turns: [
          { actorId: 'zhang-fei', role: 'interjector', reason: 'protective_reaction' },
          { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
        ],
      });
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.arbitrateScene(request, new AbortController().signal),
    ).resolves.toMatchObject({ turns: [{ actorId: 'zhang-fei' }, { actorId: 'liu-bei' }] });
    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('发言次序仲裁器');
    expect(body).toContain('明确被叫到的人通常回应，但不是强制');
    expect(body).toContain('插话者必须排在主要回应者之前');
    expect(body).toContain('明确、可回答的问题');
    expect(body).toContain('不能用推进剧情代替回答');
    expect(body).toContain('speechAct');
    expect(body).toContain('silenceReason');
    expect(body).not.toContain('trustToPlayer');
    expect(body).not.toContain('beliefs');
    expect(body).not.toContain('commitments');
  });
});

describe('DeepSeek world evolution provider', () => {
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
      return response(
        proposal(action.actionTag, request.actor.emotionalState, action.presentation),
      );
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
    const body = String(init.body);
    for (const expected of [
      '每轮最多一个',
      '不得把已经完成的行动再次宣称为本轮新结果',
      '相同称呼、句式或开场片段本身不构成错误',
      '笑声、语气词或含义不明的短句',
      '刘备帐下没有留名的亲卫',
      'story_advance',
      'requiredOutcome',
      '唯一目的地',
      '中文现场名',
      '无人回应/无人开门',
      '同一现场节拍里已有其他人物先回应',
      '明日、后日再来',
      'values、taboos、speechStyle、addressGuidance和reactionTraits',
      '人物档案是创作约束，不是本场已经发生的事件清单',
      '不得为了维护立场而补造证据',
      'presentCharacters',
      '所选动作presentation指定本轮必须至少出现的节拍kind',
      '把输出写成现场剧本台本',
      '绝不能包含任何人物引语或歌词',
      'delivery最多16字',
      '没有必要时省略delivery',
      '人物一旦开口',
      'ambient_voice',
      'beats按数组顺序',
      '每个节拍只有一种语义目的',
      'responseRequiredFromCharacterIds',
      'continuityCreationIds',
    ]) {
      expect(body).toContain(expected);
    }
    expect(JSON.parse(body)).toMatchObject({ temperature: 0.2, max_tokens: 1_536 });
    expect(body).toContain('1至8个节拍');
    expect(body).toContain('addressedCharacterIds可以使用player');
    expect(body).not.toContain('意图分类器');
  });
});

describe('DeepSeek character profile context', () => {
  it('sends Zhang Fei his complete voice constraints and the public people present', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.zhang-fei-profile',
      'zhang-fei',
      '这等候也太久了。',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
    )!;
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return response({
        ...proposal(action.actionTag, request.actor.emotionalState),
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: [],
            text: '少说闲话，看紧四周。',
          },
          { kind: 'stage_direction', phase: 'current_scene', text: '张飞扫了一眼院外。' },
        ],
      });
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await provider.evolveWorld(request, new AbortController().signal);

    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('对部属');
    expect(body).toContain('少作圆融长论');
    const sent = JSON.parse(body) as { messages: Array<{ role: string; content: string }> };
    const userRequest = JSON.parse(
      sent.messages.find((message) => message.role === 'user')!.content,
    );
    expect(userRequest.presentCharacters).toContainEqual(
      expect.objectContaining({ characterId: 'liu-bei', displayName: '刘备' }),
    );
  });
});

describe('DeepSeek world response repair', () => {
  it('regenerates one incomplete JSON output within the same provider call', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.incomplete-json',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: 'length',
                message: { content: '{"actionTag":"world-action.act3.respond-to-player"' },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        response(proposal(action.actionTag, request.actor.emotionalState, action.presentation)),
      );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({ actionTag: action.actionTag });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1]![1]!.body)).toContain('完整、可解析的JSON');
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
      .mockResolvedValueOnce(
        response({ ...proposal('illegal.action', '异常', action.presentation) }),
      )
      .mockResolvedValueOnce(
        response(proposal(action.actionTag, request.actor.emotionalState, action.presentation)),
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
      actionTag: action.actionTag,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek world audience repair', () => {
  it('repairs an audience outside the public presence list before domain commit', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.audience-repair',
      'liu-bei',
      '主公为何求贤？',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
    )!;
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: request.actor.characterId,
              addressedCharacterIds: ['not-present'],
              text: '我听见了。',
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: request.actor.characterId,
              addressedCharacterIds: [],
              text: '我听见了。',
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

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      beats: expect.any(Array),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1]![1]!.body)).toContain('addressed character is not present');
  });
});

describe('DeepSeek story destination repair', () => {
  it('names the one domain-selected destination when repairing a story move', async () => {
    const baseRequest = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.destination-repair',
      'liu-bei',
    );
    const action = baseRequest.allowedActions[0]!;
    const destination = 'location.act3.return-road';
    const request = {
      ...baseRequest,
      allowedActions: [{ ...action, allowedLocationIds: [destination] }],
    };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
          destinationLocationId: 'location.act3.cottage-exterior',
        }),
      )
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
          destinationLocationId: destination,
          beats:
            action.presentation === 'dialogue'
              ? [
                  {
                    kind: 'dialogue',
                    phase: 'action_result',
                    speakerId: request.actor.characterId,
                    addressedCharacterIds: [],
                    text: '已经抵达归途。',
                  },
                ]
              : [{ kind: 'stage_direction', phase: 'action_result', text: '一行人已经抵达归途。' }],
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
    ).resolves.toMatchObject({ destinationLocationId: destination });
    expect(fetcher).toHaveBeenCalledTimes(2);
    const repairBody = String(fetcher.mock.calls[1]![1]!.body);
    expect(repairBody).toContain(
      `唯一合法目的地是${destination}，destinationLocationId必须返回这个完整ID`,
    );
  });
});

describe('DeepSeek provider failure classification', () => {
  it.each([
    [401, 'access_denied'],
    [403, 'access_denied'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
  ] as const)('classifies HTTP %s without exposing its body', async (status, expectedKind) => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      `request.deepseek.failure.${status}`,
      'liu-bei',
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher: async () =>
        new Response('sensitive upstream body', {
          status,
          headers: { 'content-type': 'text/plain' },
        }),
    });

    await expect(provider.evolveWorld(request, new AbortController().signal)).rejects.toMatchObject(
      {
        name: 'ProviderFailure',
        kind: expectedKind,
      } satisfies Partial<ProviderFailure>,
    );
  });

  it('classifies malformed successful JSON as an invalid response', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.failure.invalid-json',
      'liu-bei',
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher: async () =>
        new Response('{not-json', { status: 200, headers: { 'content-type': 'application/json' } }),
    });

    await expect(provider.evolveWorld(request, new AbortController().signal)).rejects.toMatchObject(
      {
        name: 'ProviderFailure',
        kind: 'invalid_response',
        diagnostic: {
          stage: 'json_decode',
          repairAttempted: true,
          initialIssue: 'Provider response body was not complete JSON',
          finalIssue: 'Provider response body was not complete JSON',
        },
      } satisfies Partial<ProviderFailure>,
    );
  });
});

describe('DeepSeek provider contract diagnostics', () => {
  it('reports both contract failures when the repaired world response is still invalid', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.failure.contract-repair',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const invalid = {
      ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
      actionTag: 'world-action.unavailable',
    };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(invalid))
      .mockResolvedValueOnce(
        response({
          ...invalid,
          actionTag: action.actionTag,
          beats: [],
        }),
      );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(provider.evolveWorld(request, new AbortController().signal)).rejects.toMatchObject(
      {
        name: 'ProviderFailure',
        kind: 'invalid_response',
        diagnostic: {
          stage: 'contract_validation',
          repairAttempted: true,
          initialIssue: 'AI world action is not allowed',
          finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-8 items',
        },
      } satisfies Partial<ProviderFailure>,
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
