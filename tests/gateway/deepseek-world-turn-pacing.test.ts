import { expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  commitAct3SceneArbitration,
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
      playerNeedsOrientation: false,
      contributionPotential: false,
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

it('lets an orientation response explain through an immediate visible continuation', async () => {
  const recorded = recordPlayerWorldInput(
    createAct3WorldInitialState(),
    'command.deepseek.world.focused-question',
    '？',
  );
  const arbitrationRequest = buildAct3SceneArbitrationRequest(
    recorded,
    'request.deepseek.world.focused-question.arbitration',
  );
  const interactive = commitAct3SceneArbitration(recorded, arbitrationRequest, {
    contractVersion: arbitrationRequest.contractVersion,
    requestId: arbitrationRequest.requestId,
    basedOnRevision: arbitrationRequest.worldRevision,
    speechAct: 'unclear',
    playerNeedsOrientation: true,
    contributionPotential: false,
    responseNeed: 'required',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'addressed' }],
  });
  const request = buildAct3WorldEvolutionRequest(
    interactive,
    'request.deepseek.world.focused-question.answer',
    'liu-bei',
    '？',
  );
  const action = request.allowedActions.find(
    (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
  )!;
  const fetcher = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
    void _input;
    void _init;
    return response({
      actionTag: action.actionTag,
      screenplay: [
        {
          characterDialogue: {
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: ['player'],
            text: '先看清变的是兵，还是旗。',
          },
        },
      ],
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
      completedActionTag: null,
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
  expect(userRequest.turnInstruction).toContain('玩家当前没有理解所承接的现场');
  expect(userRequest.turnInstruction).toContain('可观察变化');
  expect(userRequest.turnInstruction).toContain('不必强行推进');
  expect(systemPrompt).toContain('一轮只承担一个主要现场功能');
  expect(systemPrompt).toContain('简短回答可以只有一项');
  expect(systemPrompt).not.toContain('通常返回3至6项');
});
