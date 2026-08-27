import { expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  commitCampaignSceneArbitration,
  commitAct3SceneArbitration,
  createCampaignWorldInitialState,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function provider(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });
}

it('defaults an omitted continuation to hold when the player requires an answer', async () => {
  const state = recordPlayerWorldInput(
    createAct3WorldInitialState(),
    'command.deepseek.arbitration.required-answer',
    '此事缘由是什么？',
  );
  const request = buildAct3SceneArbitrationRequest(
    state,
    'request.deepseek.arbitration.required-answer',
  );
  const fetcher = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    void _input;
    void _init;
    return response({
      speechAct: 'question',
      responseNeed: 'required',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'addressed' }],
    });
  });

  await expect(
    provider(fetcher).arbitrateScene(request, new AbortController().signal),
  ).resolves.toMatchObject({ responseNeed: 'required', sceneContinuation: 'hold' });
});

it('gives a concrete player question one focused response beat', async () => {
  const recorded = recordPlayerWorldInput(
    createAct3WorldInitialState(),
    'command.deepseek.world.focused-question',
    '这阵为什么变了？',
  );
  const arbitrationRequest = buildAct3SceneArbitrationRequest(
    recorded,
    'request.deepseek.world.focused-question.arbitration',
  );
  const interactive = commitAct3SceneArbitration(recorded, arbitrationRequest, {
    contractVersion: arbitrationRequest.contractVersion,
    requestId: arbitrationRequest.requestId,
    basedOnRevision: arbitrationRequest.worldRevision,
    speechAct: 'question',
    responseNeed: 'required',
    sceneContinuation: 'hold',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'addressed' }],
  });
  const request = buildAct3WorldEvolutionRequest(
    interactive,
    'request.deepseek.world.focused-question.answer',
    'liu-bei',
    '这阵为什么变了？',
  );
  const action = request.allowedActions.find(
    (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
  )!;
  const fetcher = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    void _input;
    void _init;
    return response({
      actionTag: action.actionTag,
      scene: {
        sceneResponse: {
          status: 'success',
          screenplay: [
            {
              characterDialogue: {
                speakerId: request.actor.characterId,
                addressedCharacterIds: ['player'],
                text: '先看清变的是兵，还是旗。',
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
    });
  });

  await provider(fetcher).evolveWorld(request, new AbortController().signal);

  const body = JSON.parse(String(fetcher.mock.calls[0]![1]!.body)) as {
    messages: Array<{ role: string; content: string }>;
  };
  const systemPrompt = body.messages.find((message) => message.role === 'system')!.content;
  const userRequest = JSON.parse(
    body.messages.find((message) => message.role === 'user')!.content,
  ) as { turnInstruction: string };
  expect(userRequest.turnInstruction).toContain('先直接处理玩家这一次的表达');
  expect(userRequest.turnInstruction).toContain('回应结束即可停下');
  expect(userRequest.turnInstruction).toContain('不要为了场景目标另作总结或推进下一步');
  expect(userRequest.turnInstruction).toContain('不得在这一回应里执行新的观察、验证或处置');
  expect(userRequest.turnInstruction).toContain('仍然未知');
  expect(systemPrompt).toContain('一轮只承担一个主要现场功能');
  expect(systemPrompt).toContain('短确认、停顿或情绪回应本身也可以构成完整一轮');
  expect(systemPrompt).not.toContain('通常返回3至6项');
});

it('treats a held campaign reply as a closed response that cannot reopen player waiting', async () => {
  const recorded = recordPlayerWorldInput(
    createCampaignWorldInitialState(),
    'command.deepseek.campaign.closed-reply',
    '没注意，不知道。',
  );
  const arbitrationRequest = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.deepseek.campaign.closed-reply.arbitration',
  );
  const interactive = commitCampaignSceneArbitration(recorded, arbitrationRequest, {
    contractVersion: arbitrationRequest.contractVersion,
    requestId: arbitrationRequest.requestId,
    basedOnRevision: arbitrationRequest.worldRevision,
    speechAct: 'acknowledgement',
    responseNeed: 'required',
    sceneContinuation: 'hold',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'addressed' }],
  });
  const request = buildCampaignWorldEvolutionRequest(
    interactive,
    'request.deepseek.campaign.closed-reply.world',
    'xu-shu',
    '没注意，不知道。',
  );
  const action = request.allowedActions[0]!;
  const fetcher = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    void _input;
    void _init;
    return response({
      actionTag: action.actionTag,
      scene: {
        status: 'success',
        before: [],
        result: [
          {
            characterDialogue: {
              speakerId: request.actor.characterId,
              addressedCharacterIds: ['player'],
              text: '无妨，眼下还不能据此断定。',
            },
          },
        ],
      },
      playerResponseExpectation: 'none',
      timeAdvanceMs: 500,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: request.actor.emotionalState,
      destinationLocationId: null,
    });
  });

  await provider(fetcher).evolveWorld(request, new AbortController().signal);

  const body = JSON.parse(String(fetcher.mock.calls[0]![1]!.body)) as {
    messages: Array<{ role: string; content: string }>;
  };
  const userRequest = JSON.parse(
    body.messages.find((message) => message.role === 'user')!.content,
  ) as { turnInstruction: string; requiredOutcome: string | null };
  expect(action).toMatchObject({ kind: 'speak', completion: 'required' });
  expect(userRequest.turnInstruction).toContain('闭合回应');
  expect(userRequest.turnInstruction).toContain('不得提出新的问题、委托或观察要求');
  expect(userRequest.requiredOutcome).toContain('不得重新建立玩家等待');
});

it('keeps a sole autonomous invitation grounded in already established observations', async () => {
  const request = buildCampaignWorldEvolutionRequest(
    createCampaignWorldInitialState(),
    'request.deepseek.campaign.grounded-invitation',
    'xu-shu',
  );
  const action = request.allowedActions[0]!;
  const fetcher = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    void _input;
    void _init;
    return response({
      actionTag: action.actionTag,
      scene: {
        sceneResponse: {
          status: 'success',
          screenplay: [
            {
              characterDialogue: {
                speakerId: request.actor.characterId,
                addressedCharacterIds: ['player'],
                text: '眼下只能确认主力未随轻兵换位。你可愿现在近前核验？',
              },
            },
          ],
        },
      },
      playerResponseExpectation: 'requested',
      timeAdvanceMs: 500,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: request.actor.emotionalState,
      destinationLocationId: null,
    });
  });

  await provider(fetcher).evolveWorld(request, new AbortController().signal);

  const body = JSON.parse(String(fetcher.mock.calls[0]![1]!.body)) as {
    messages: Array<{ role: string; content: string }>;
  };
  const userRequest = JSON.parse(
    body.messages.find((message) => message.role === 'user')!.content,
  ) as { turnInstruction: string };
  expect(userRequest.turnInstruction).toContain('只把已经建立的冲突转成一次玩家介入邀请');
  expect(userRequest.turnInstruction).toContain('不得让任何人物补充新的具体观察');
  expect(userRequest.turnInstruction).toContain('只询问亲卫现在可以表达或采取的选择');
});

it('lists valid continuation event ids when repairing arbitration output', async () => {
  const recorded = recordPlayerWorldInput(
    createCampaignWorldInitialState(),
    'command.deepseek.arbitration.invalid-continuation',
    '没注意，不知道。',
  );
  const request = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.deepseek.arbitration.invalid-continuation',
  );
  const validContinuationIds = request.visibleEvents
    .map((event) => event.eventId)
    .filter((eventId) => eventId !== request.triggerEvent.eventId);
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      response({
        speechAct: 'statement',
        responseNeed: 'optional',
        sceneContinuation: 'hold',
        continuationEventId: 'event.world.unavailable',
        silenceReason: null,
        turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'sceneLead' }],
      }),
    )
    .mockResolvedValueOnce(
      response({
        speechAct: 'statement',
        responseNeed: 'optional',
        sceneContinuation: 'hold',
        continuationEventId: null,
        silenceReason: null,
        turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
      }),
    );

  await expect(
    provider(fetcher).arbitrateScene(request, new AbortController().signal),
  ).resolves.toMatchObject({ continuationEventId: null });

  const repairBody = JSON.parse(String(fetcher.mock.calls[1]![1]!.body)) as {
    messages: Array<{ role: string; content: string }>;
  };
  const repairInstruction = repairBody.messages.at(-1)!.content;
  expect(repairInstruction).toContain('continuationEventId只能是null');
  for (const eventId of validContinuationIds) {
    expect(repairInstruction).toContain(eventId);
  }
});
