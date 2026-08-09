import { describe, expect, it } from 'vitest';

import { createAiGatewayHandler, type GatewayLogEvent } from '../../apps/ai-gateway/src/index';
import {
  parseAiDialogueStreamEvent,
  parseAiInteractionCandidateResponse,
} from '../../packages/contracts/src/index';
import {
  DeterministicProvider,
  allowedOrigin,
  dialoguePayload,
  gatewayOptions,
  interactionPayload,
  postRequest,
  readJson,
} from './fixtures';

describe('AI gateway HTTP success paths', () => {
  it('strictly parses an interaction request and returns only a validated candidate', async () => {
    const provider = new DeterministicProvider();
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const response = await handler(postRequest('/v1/ai/interaction', interactionPayload()));
    const body = parseAiInteractionCandidateResponse(await response.json());

    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe(allowedOrigin);
    expect(response.headers.get('access-control-allow-origin')).not.toBe('*');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toEqual({
      contractVersion: 3,
      requestId: 'request.gateway.interaction.001',
      candidateId: 'candidate.zhangfei.restate-lord-order',
      confidence: 'high',
    });
    expect(provider.intentCalls).toHaveLength(1);
    expect(provider.intentCalls[0]?.playerText).toContain('先守好门外');
  });

  it('emits validated NDJSON only after the complete provider result is safe', async () => {
    const provider = new DeterministicProvider();
    const handler = createAiGatewayHandler(
      gatewayOptions(provider, {
        dialogueChunkCharacters: 8,
      }),
    );

    const response = await handler(postRequest('/v1/ai/dialogue', dialoguePayload()));
    const records = (await response.text())
      .trim()
      .split('\n')
      .map((line) => parseAiDialogueStreamEvent(JSON.parse(line)));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/x-ndjson');
    expect(records[0]).toMatchObject({
      contractVersion: 5,
      type: 'start',
      requestId: 'request.gateway.dialogue.001',
    });
    expect(records.at(-1)?.type).toBe('complete');
    const deltas = records
      .filter((event) => event.type === 'text_delta')
      .map((event) => event.text)
      .join('');
    const complete = records.at(-1);
    expect(complete?.type === 'complete' ? complete.response.line.text : null).toBe(deltas);
    expect(complete?.type === 'complete' ? complete.response.observableReaction : null).toContain(
      '张飞',
    );
    expect(records.filter((event) => event.type === 'text_delta').length).toBeGreaterThan(1);
    expect(provider.dialogueCalls).toHaveLength(1);
  });

  it('handles an exact preflight without wildcarding origins or headers', async () => {
    const handler = createAiGatewayHandler(gatewayOptions(new DeterministicProvider()));
    const request = new Request('https://gateway.longzhong.test/v1/ai/dialogue', {
      method: 'OPTIONS',
      headers: {
        origin: allowedOrigin,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type',
      },
    });

    const response = await handler(request);

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(allowedOrigin);
    expect(response.headers.get('access-control-allow-methods')).toBe('POST');
    expect(response.headers.get('access-control-allow-headers')).toBe('Content-Type');
    expect(response.headers.get('vary')).toBe('Origin');
  });
});

describe('AI gateway request validation', () => {
  it.each([
    ['unknown request fields', interactionPayload({ nextSceneId: 'ending' })],
    ['oversized player text', interactionPayload({ playerText: '长'.repeat(281) })],
    ['unsupported contract version', interactionPayload({ contractVersion: 99 })],
  ])('rejects %s without calling the provider', async (_label, payload) => {
    const provider = new DeterministicProvider();
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const response = await handler(postRequest('/v1/ai/interaction', payload));

    expect(response.status).toBe(400);
    expect(await readJson(response)).toMatchObject({ error: { code: 'invalid_request' } });
    expect(provider.intentCalls).toEqual([]);
  });

  it('strictly rejects unknown dialogue request fields before provider access', async () => {
    const provider = new DeterministicProvider();
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const response = await handler(
      postRequest('/v1/ai/dialogue', dialoguePayload({ metricEffects: { loyalty: 100 } })),
    );

    expect(response.status).toBe(400);
    expect(await readJson(response)).toMatchObject({ error: { code: 'invalid_request' } });
    expect(provider.dialogueCalls).toEqual([]);
  });

  it('enforces method, media type, body bytes, route and exact origin boundaries', async () => {
    const provider = new DeterministicProvider();
    const handler = createAiGatewayHandler(
      gatewayOptions(provider, {
        maxBodyBytes: 128,
      }),
    );
    const wrongMethod = await handler(
      new Request('https://gateway.longzhong.test/v1/ai/interaction', { method: 'GET' }),
    );
    const wrongType = await handler(
      new Request('https://gateway.longzhong.test/v1/ai/interaction', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', origin: allowedOrigin },
        body: '{}',
      }),
    );
    const tooLarge = await handler(postRequest('/v1/ai/interaction', interactionPayload()));
    const unknownRoute = await handler(
      new Request('https://gateway.longzhong.test/v1/ai/unknown', { method: 'POST' }),
    );
    const wrongOrigin = await handler(
      postRequest('/v1/ai/interaction', interactionPayload(), { origin: 'https://evil.example' }),
    );

    expect(wrongMethod.status).toBe(405);
    expect(wrongType.status).toBe(415);
    expect(tooLarge.status).toBe(413);
    expect(unknownRoute.status).toBe(404);
    expect(wrongOrigin.status).toBe(403);
    expect(wrongOrigin.headers.has('access-control-allow-origin')).toBe(false);
    expect(provider.intentCalls).toEqual([]);
  });

  it('never writes player text into structured logs', async () => {
    const events: GatewayLogEvent[] = [];
    const handler = createAiGatewayHandler(
      gatewayOptions(new DeterministicProvider(), {
        logSink: { write: (event) => events.push(event) },
      }),
    );

    await handler(postRequest('/v1/ai/interaction', interactionPayload()));

    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toContain('三将军');
    expect(events[0]).toMatchObject({
      event: 'request_completed',
      route: 'interaction',
      requestId: 'request.gateway.interaction.001',
      status: 200,
    });
  });
});
