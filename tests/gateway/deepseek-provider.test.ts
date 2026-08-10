import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/index';
import {
  parseAiDialogueRequest,
  parseAiInteractionCandidateRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { dialoguePayload, interactionPayload } from './fixtures';

function providerResponse(content: Record<string, unknown>): Response {
  return Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });
}

function providerWith(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.deepseek.com/',
    apiKey: 'test-key-not-a-real-secret',
    model: 'deepseek-v4-flash',
    fetcher,
  });
}

function worldRequest() {
  return parseAiWorldEvolutionRequest({
    contractVersion: 1,
    requestId: 'request.world.provider-repair',
    chapterId: 'longzhong',
    actId: 'act3.two-visits',
    sceneId: 'scene.act3.prepare-first-visit',
    worldRevision: 0,
    simulationTimeMs: 0,
    actor: {
      characterId: 'liu-bei',
      locationId: 'location.act3.xinye-residence',
      persona: '以诚待人。',
      trustToPlayer: 55,
      beliefs: [],
      goals: ['准备前往隆中'],
      emotionalState: '郑重',
      relevantMemories: [],
    },
    visibleEvents: [],
    playerInput: '哈哈',
    allowedActions: [
      {
        actionTag: 'world-action.act3.continue-current-goal',
        kind: 'act',
        description: '在原处继续当前准备',
        allowedLocationIds: [],
      },
      {
        actionTag: 'world-action.act3.move',
        kind: 'move',
        description: '移动至隆中道路',
        allowedLocationIds: ['location.act3.longzhong-road'],
      },
    ],
    constraints: ['不得瞬移'],
    repairOfRequestId: null,
  });
}

function worldProposal(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    actionTag: 'world-action.act3.continue-current-goal',
    publicText: '刘备命人先整理礼单。',
    observableAction: '他仍留在原处核对。',
    addressedCharacterIds: [],
    timeAdvanceMs: 300_000,
    evidence: [],
    beliefUpdates: [],
    goalUpdate: '继续准备第一次拜访',
    emotionalState: '郑重',
    destinationLocationId: null,
    nextDecisionInMs: 300_000,
    ...overrides,
  };
}

describe('DeepSeek gateway provider', () => {
  it('classifies only the supplied candidate list with structured continuity context', async () => {
    const fetcher = vi.fn<typeof fetch>(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body).toMatchObject({
        model: 'deepseek-v4-flash',
        response_format: { type: 'json_object' },
        thinking: { type: 'disabled' },
        stream: false,
      });
      expect(JSON.stringify(body)).toContain('记得自己被关羽劝住');
      expect(JSON.stringify(body)).toContain('candidate.zhangfei.restate-lord-order');
      return providerResponse({
        candidateId: 'candidate.zhangfei.restate-lord-order',
        confidence: 'high',
      });
    });
    const request = parseAiInteractionCandidateRequest(interactionPayload());
    const response = await providerWith(fetcher).classifyInteraction(
      request,
      new AbortController().signal,
    );

    expect(response).toEqual({
      contractVersion: 3,
      requestId: request.requestId,
      candidateId: 'candidate.zhangfei.restate-lord-order',
      confidence: 'high',
    });
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.deepseek.com/chat/completions',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('generates one expression grounded in remembered facts and open matters', async () => {
    const fetcher = vi.fn<typeof fetch>(async (_input, init) => {
      expect(JSON.stringify(JSON.parse(String(init?.body)))).toContain('speakerContext');
      return providerResponse({
        text: '命令俺听见了。且看你把眼前差事做稳。',
        emotion: 'firm',
        citedFactIds: ['fact.act4.confirmed-zhangfei-intent'],
        observableReaction: '张飞抱起双臂，目光仍停在你身上。',
        transitionText: '他朝外侧人马一抬下巴。',
      });
    });
    const request = parseAiDialogueRequest(dialoguePayload());
    const response = await providerWith(fetcher).generateDialogue(
      request,
      new AbortController().signal,
    );

    expect(response).toMatchObject({
      contractVersion: 6,
      requestId: request.requestId,
      line: {
        speakerId: 'zhang-fei',
        emotion: 'firm',
      },
      observableReaction: expect.stringContaining('张飞'),
    });
  });

  it('rejects transport errors and malformed OpenAI-compatible envelopes', async () => {
    const request = parseAiDialogueRequest(dialoguePayload());
    await expect(
      providerWith(async () => new Response('unavailable', { status: 503 })).generateDialogue(
        request,
        new AbortController().signal,
      ),
    ).rejects.toThrow(/503/);
    await expect(
      providerWith(async () => Response.json({ choices: [] })).generateDialogue(
        request,
        new AbortController().signal,
      ),
    ).rejects.toThrow(/empty/);
  });
});

describe('DeepSeek world proposal repair', () => {
  it('asks the real provider to repair a structurally invalid world proposal once', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
        expect(JSON.stringify(body.messages)).toContain('addressedCharacterIds不得包含player');
        expect(JSON.stringify(body.messages)).toContain('不能只说“往隆中方向去”');
        expect(JSON.stringify(body.messages)).toContain('不得把桥接拆成多轮赶路');
        expect(JSON.stringify(body.messages)).toContain('“继续现场”只是界面节奏控制');
        expect(JSON.stringify(body.messages)).toContain('不得写成“好，你既有心”');
        expect(JSON.stringify(body.messages)).toContain(
          '不得把它写进剧情、对白或理解为玩家现实等待',
        );
        const payload = JSON.parse(body.messages.at(-1)!.content) as Record<string, unknown>;
        expect(payload.latestPlayerEvent).toEqual({ actorId: 'player', exactText: '哈哈' });
        expect(payload).not.toHaveProperty('playerInput');
        return providerResponse(
          worldProposal({
            destinationLocationId: 'location.act3.longzhong-road',
          }),
        );
      })
      .mockImplementationOnce(async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
        expect(body.messages.at(-1)?.content).toContain('AI world destination is not allowed');
        return providerResponse(worldProposal());
      });
    const request = worldRequest();

    const response = await providerWith(fetcher).evolveWorld?.(
      request,
      new AbortController().signal,
    );

    expect(parseAiWorldEvolutionResponse(response).destinationLocationId).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('repairs evidence field names without inventing a local fallback', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        providerResponse(
          worldProposal({
            evidence: [{ type: 'considered_expression', summary: '玩家询问求贤之事' }],
          }),
        ),
      )
      .mockImplementationOnce(async (_input, init) => {
        const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
        expect(body.messages.at(-1)?.content).toContain('unknown fields: type');
        return providerResponse(
          worldProposal({
            evidence: [{ kind: 'considered_expression', summary: '玩家询问求贤之事' }],
          }),
        );
      });

    const response = await providerWith(fetcher).evolveWorld?.(
      worldRequest(),
      new AbortController().signal,
    );

    expect(parseAiWorldEvolutionResponse(response).evidence[0]?.kind).toBe('considered_expression');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
