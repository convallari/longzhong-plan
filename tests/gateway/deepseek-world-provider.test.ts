import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { ProviderFailure } from '../../apps/ai-gateway/src/provider-failure';
import {
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';
import { WORLD_PROMPT_EXPECTATIONS } from './support/deepseek-world-prompt-expectations';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function proposal(
  actionTag: string,
  emotionalState: string,
  presentation = 'stage_direction',
  sceneKind: 'scene_response' | 'world_action_result' = 'world_action_result',
) {
  const screenplay =
    presentation === 'dialogue'
      ? [
          {
            characterDialogue: {
              speakerId: 'liu-bei',
              addressedCharacterIds: [],
              text: '随行准备已经核对。',
            },
          },
        ]
      : [
          {
            stageDirection: { text: '刘备核对了随行准备。' },
          },
          {
            stageDirection: { text: '他把礼单收回袖中。' },
          },
        ];
  return {
    actionTag,
    scene:
      sceneKind === 'scene_response'
        ? { sceneResponse: { status: 'success', screenplay } }
        : { worldActionResult: { status: 'success', before: [], result: screenplay } },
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
        sceneContinuation: 'may',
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
    expect(body).toContain('现场的节拍仲裁器');
    expect(body).toContain('triggerEvent.kind是玩家已经明确选择的表达方式');
    expect(body).toContain('player_utterance表示对当前所有在场人物公开说出');
    expect(body).toContain('输入方式是权威边界');
    expect(body).toContain('至少选择一个primary来承载后续可见行动结果');
    expect(body).toContain('明确被叫到的人通常回应，但不是强制');
    expect(body).toContain('不锁定screenplay中的开口顺序');
    expect(body).toContain('明确、可回答的问题');
    expect(body).toContain('不能用推进剧情代替回答');
    expect(body).toContain('具体问题、请求或需要澄清的表达通常使用hold');
    expect(body).toContain('不得仅因sceneObjective仍未完成选择may或continue');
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
      return response({
        ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
        nextDecisionInMs: 0,
      });
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = await provider.evolveWorld(request, new AbortController().signal);

    expect(result).toMatchObject({
      actionTag: action.actionTag,
      playerResponseExpectation: 'none',
      nextDecisionInMs: 45_000,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('visibleEvents与replyToEvent中的kind是权威表达方式');
    expect(body).toContain('不得把行动文字改写成亲卫说出的台词');
    const sent = JSON.parse(body) as { messages: { content: string }[] };
    for (const expected of WORLD_PROMPT_EXPECTATIONS) {
      expect(body).toContain(expected);
    }
    expect(JSON.parse(sent.messages[1]!.content)).toMatchObject({ sceneContinuation: 'continue' });
    expect(JSON.parse(body)).toMatchObject({ temperature: 0.2, max_tokens: 2_048 });
    expect(body).not.toContain('通常返回3至6项');
    expect(body).toContain('对亲卫说话使用player');
    expect(body).not.toContain('nextDecisionInMs');
    expect(body).not.toContain('意图分类器');
  });
});

describe('DeepSeek character profile context', () => {
  it('sends Zhang Fei his complete voice constraints and the public people present', async () => {
    const recorded = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.deepseek.world.zhang-fei-profile',
      '这等候也太久了。',
    );
    const request = buildAct3WorldEvolutionRequest(
      recorded,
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
        ...proposal(
          action.actionTag,
          request.actor.emotionalState,
          action.presentation,
          'scene_response',
        ),
        scene: {
          sceneResponse: {
            status: 'success',
            screenplay: [
              {
                characterDialogue: {
                  speakerId: request.actor.characterId,
                  addressedCharacterIds: [],
                  text: '少说闲话，看紧四周。',
                },
              },
              {
                stageDirection: {
                  text: '张飞扫了一眼院外。',
                },
              },
            ],
          },
        },
      });
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = await provider.evolveWorld(request, new AbortController().signal);

    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(result).toMatchObject({
      beats: [
        expect.objectContaining({ kind: 'dialogue', speakerId: 'zhang-fei' }),
        expect.objectContaining({ kind: 'stage_direction' }),
      ],
    });
    expect(body).toContain('对部属');
    expect(body).toContain('少作圆融长论');
    const sent = JSON.parse(body) as { messages: Array<{ role: string; content: string }> };
    const userRequest = JSON.parse(
      sent.messages.find((message) => message.role === 'user')!.content,
    );
    expect(userRequest.actor).not.toHaveProperty('relevantMemories');
    expect(userRequest.visibleEvents).toContainEqual(
      expect.objectContaining({ actorId: 'player' }),
    );
    expect(userRequest.latestPlayerEventId).toBe('event.world.1');
    expect(
      sent.messages.find((message) => message.role === 'user')!.content.split('这等候也太久了。'),
    ).toHaveLength(2);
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
          scene: {
            sceneResponse: {
              status: 'success',
              screenplay: [
                {
                  characterDialogue: {
                    speakerId: request.actor.characterId,
                    addressedCharacterIds: ['not-present'],
                    text: '我听见了。',
                  },
                },
              ],
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        response({
          ...proposal(action.actionTag, request.actor.emotionalState, action.presentation),
          scene: {
            sceneResponse: {
              status: 'success',
              screenplay: [
                {
                  characterDialogue: {
                    speakerId: request.actor.characterId,
                    addressedCharacterIds: [],
                    text: '我听见了。',
                  },
                },
              ],
            },
          },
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
          scene: {
            worldActionResult: {
              status: 'success',
              before: [],
              result:
                action.presentation === 'dialogue'
                  ? [
                      {
                        characterDialogue: {
                          speakerId: request.actor.characterId,
                          addressedCharacterIds: [],
                          text: '已经抵达归途。',
                        },
                      },
                    ]
                  : [
                      {
                        stageDirection: {
                          text: '一行人已经抵达归途。',
                        },
                      },
                    ],
            },
          },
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
          scene: { worldActionResult: { status: 'success', before: [], result: [] } },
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
          finalIssue:
            'ProviderWorldScene.worldActionResult must contain at least one visible result beat',
        },
      } satisfies Partial<ProviderFailure>,
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
