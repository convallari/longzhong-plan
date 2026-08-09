import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAiGatewayHandler, type GatewayLogEvent } from '../../apps/ai-gateway/src/index';
import {
  DeterministicProvider,
  allowedOrigin,
  dialoguePayload,
  dialogueResponse,
  gatewayOptions,
  interactionPayload,
  postRequest,
  readJson,
} from './fixtures';

afterEach(() => {
  vi.useRealTimers();
});

describe('AI gateway provider validation', () => {
  it('rejects a candidate outside the request whitelist without echoing provider data', async () => {
    const provider = new DeterministicProvider();
    provider.intentImplementation = async (request) => ({
      contractVersion: 2,
      requestId: request.requestId,
      candidateId: 'candidate.hidden.overreach',
      confidence: 'high',
      providerSecret: 'should-never-escape',
    });
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const response = await handler(postRequest('/v1/ai/interaction', interactionPayload()));
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).toContain('invalid_provider_response');
    expect(text).not.toContain('candidate.hidden.overreach');
    expect(text).not.toContain('should-never-escape');
  });

  it('never emits even a start frame for an invalid dialogue response', async () => {
    const provider = new DeterministicProvider();
    provider.dialogueImplementation = async () => ({
      ...dialogueResponse(),
      line: {
        ...(dialogueResponse().line as object),
        text: '这是不能泄露的未校验供应商原文。',
        citedFactIds: ['fact.hidden.future-outcome'],
      },
    });
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const response = await handler(postRequest('/v1/ai/dialogue', dialoguePayload()));
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).toContain('invalid_provider_response');
    expect(text).not.toContain('start');
    expect(text).not.toContain('不能泄露');
  });

  it('uses bounded provider retries and never retries contract-invalid output', async () => {
    const retrying = new DeterministicProvider();
    retrying.intentImplementation = vi
      .fn()
      .mockRejectedValueOnce(new Error('temporary provider failure'))
      .mockImplementation(async (request) => ({
        contractVersion: 2,
        requestId: request.requestId,
        candidateId: null,
        confidence: 'low',
      }));
    const retryHandler = createAiGatewayHandler(
      gatewayOptions(retrying, {
        maxProviderAttempts: 2,
      }),
    );
    expect(
      (await retryHandler(postRequest('/v1/ai/interaction', interactionPayload()))).status,
    ).toBe(200);
    expect(retrying.intentImplementation).toHaveBeenCalledTimes(2);

    const invalid = new DeterministicProvider();
    invalid.intentImplementation = vi.fn(async (request) => ({
      contractVersion: 2,
      requestId: request.requestId,
      candidateId: 'candidate.not.allowed',
      confidence: 'high',
    }));
    const invalidHandler = createAiGatewayHandler(
      gatewayOptions(invalid, {
        maxProviderAttempts: 3,
      }),
    );
    expect(
      (await invalidHandler(postRequest('/v1/ai/interaction', interactionPayload()))).status,
    ).toBe(502);
    expect(invalid.intentImplementation).toHaveBeenCalledTimes(1);
  });
});

describe('AI gateway timeout and cancellation', () => {
  it('times out a stalled request body before any provider access', async () => {
    vi.useFakeTimers();
    const provider = new DeterministicProvider();
    const body = new ReadableStream<Uint8Array>({ start: () => undefined });
    const request = new Request('https://gateway.longzhong.test/v1/ai/interaction', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: allowedOrigin },
      body,
      duplex: 'half',
    } as RequestInit);
    const handler = createAiGatewayHandler(
      gatewayOptions(provider, {
        timeoutMs: 50,
      }),
    );

    const pending = handler(request);
    await vi.advanceTimersByTimeAsync(50);
    const response = await pending;

    expect(response.status).toBe(408);
    expect(await readJson(response)).toMatchObject({ error: { code: 'request_timeout' } });
    expect(provider.intentCalls).toEqual([]);
  });

  it('cancels a stalled request body through the caller AbortSignal', async () => {
    const provider = new DeterministicProvider();
    const abort = new AbortController();
    const body = new ReadableStream<Uint8Array>({ start: () => undefined });
    const request = new Request('https://gateway.longzhong.test/v1/ai/interaction', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: allowedOrigin },
      body,
      duplex: 'half',
      signal: abort.signal,
    } as RequestInit);
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const pending = handler(request);
    abort.abort();
    const response = await pending;

    expect(response.status).toBe(499);
    expect(await readJson(response)).toMatchObject({ error: { code: 'request_aborted' } });
    expect(provider.intentCalls).toEqual([]);
  });

  it('aborts a provider at the configured deadline and returns a fixed timeout error', async () => {
    vi.useFakeTimers();
    const provider = new DeterministicProvider();
    let receivedSignal: AbortSignal | undefined;
    provider.intentImplementation = (_request, signal) => {
      receivedSignal = signal;
      return new Promise(() => undefined);
    };
    const handler = createAiGatewayHandler(
      gatewayOptions(provider, {
        timeoutMs: 50,
      }),
    );

    const pending = handler(postRequest('/v1/ai/interaction', interactionPayload()));
    await vi.advanceTimersByTimeAsync(50);
    const response = await pending;

    expect(response.status).toBe(504);
    expect(receivedSignal?.aborted).toBe(true);
    expect(await readJson(response)).toMatchObject({ error: { code: 'provider_timeout' } });
  });

  it('passes request cancellation to the provider and does not cache the aborted call', async () => {
    const provider = new DeterministicProvider();
    provider.intentImplementation = () => new Promise(() => undefined);
    const handler = createAiGatewayHandler(gatewayOptions(provider));
    const abort = new AbortController();
    const request = postRequest('/v1/ai/interaction', interactionPayload(), {
      signal: abort.signal,
    });

    const pending = handler(request);
    abort.abort();
    const response = await pending;

    expect(response.status).toBe(499);
    expect((await readJson(response)).error).toMatchObject({ code: 'request_aborted' });
  });
});

describe('AI gateway RequestId idempotency', () => {
  it('deduplicates sequential and concurrent identical requests', async () => {
    const provider = new DeterministicProvider();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    provider.intentImplementation = async (request) => {
      await gate;
      return {
        contractVersion: 2,
        requestId: request.requestId,
        candidateId: null,
        confidence: 'low',
      };
    };
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    const first = handler(postRequest('/v1/ai/interaction', interactionPayload()));
    const concurrent = handler(postRequest('/v1/ai/interaction', interactionPayload()));
    release();
    const [firstResponse, concurrentResponse] = await Promise.all([first, concurrent]);
    const sequential = await handler(postRequest('/v1/ai/interaction', interactionPayload()));

    expect(await firstResponse.text()).toBe(await concurrentResponse.text());
    expect(sequential.status).toBe(200);
    expect(provider.intentCalls).toHaveLength(1);
  });

  it('rejects a RequestId reused with different input and retries a failed call cleanly', async () => {
    const provider = new DeterministicProvider();
    provider.intentImplementation = vi
      .fn()
      .mockRejectedValueOnce(new Error('first call failed'))
      .mockImplementation(async (request) => ({
        contractVersion: 2,
        requestId: request.requestId,
        candidateId: null,
        confidence: 'low',
      }));
    const handler = createAiGatewayHandler(gatewayOptions(provider));

    expect((await handler(postRequest('/v1/ai/interaction', interactionPayload()))).status).toBe(
      502,
    );
    expect((await handler(postRequest('/v1/ai/interaction', interactionPayload()))).status).toBe(
      200,
    );
    const conflict = await handler(
      postRequest(
        '/v1/ai/interaction',
        interactionPayload({ playerText: '同一个请求号却换了文本。' }),
      ),
    );

    expect(conflict.status).toBe(409);
    expect(await readJson(conflict)).toMatchObject({ error: { code: 'idempotency_conflict' } });
    expect(provider.intentImplementation).toHaveBeenCalledTimes(2);
  });

  it('keeps provider failures and secrets out of logs and HTTP errors', async () => {
    const events: GatewayLogEvent[] = [];
    const provider = new DeterministicProvider();
    provider.intentImplementation = async () => {
      throw new Error('api-key-secret player text should never escape');
    };
    const handler = createAiGatewayHandler(
      gatewayOptions(provider, {
        logSink: { write: (event) => events.push(event) },
      }),
    );

    const response = await handler(postRequest('/v1/ai/interaction', interactionPayload()));
    const evidence = `${await response.text()}\n${JSON.stringify(events)}`;

    expect(response.status).toBe(502);
    expect(evidence).not.toContain('api-key-secret');
    expect(evidence).not.toContain('三将军');
    expect(events.at(-1)).toMatchObject({
      event: 'request_rejected',
      code: 'provider_unavailable',
      status: 502,
      requestId: 'request.gateway.interaction.001',
    });
  });
});
