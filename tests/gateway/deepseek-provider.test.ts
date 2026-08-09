import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/index';
import {
  parseAiDialogueRequest,
  parseAiInteractionCandidateRequest,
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
      contractVersion: 5,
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
