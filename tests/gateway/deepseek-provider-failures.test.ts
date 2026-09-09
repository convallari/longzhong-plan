import { describe, expect, it } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { ProviderFailure } from '../../apps/ai-gateway/src/provider-failure';
import type { AiProviderFailureCaptureSink } from '../../apps/ai-gateway/src/provider-failure-capture';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function providerWith(fetcher: typeof fetch, failureCaptureSink?: AiProviderFailureCaptureSink) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
    ...(failureCaptureSink === undefined ? {} : { failureCaptureSink }),
  });
}

function requestFor(suffix: string) {
  return buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    `request.deepseek.failure.${suffix}`,
    'liu-bei',
  );
}

describe('DeepSeek provider failure classification', () => {
  it.each([
    [401, 'access_denied'],
    [403, 'access_denied'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
  ] as const)('classifies HTTP %s without exposing its body', async (status, expectedKind) => {
    const provider = providerWith(async () =>
      Promise.resolve(new Response('sensitive upstream body', { status })),
    );

    await expect(
      provider.evolveWorld(requestFor(String(status)), new AbortController().signal),
    ).rejects.toMatchObject({
      name: 'ProviderFailure',
      kind: expectedKind,
      diagnostic: {
        stage: 'provider_http',
        repairAttempted: false,
        initialIssue: `Upstream HTTP status ${status}`,
      },
    } satisfies Partial<ProviderFailure>);
  });

  it('reports a safe transport category without exposing the thrown network message', async () => {
    const provider = providerWith(async () => {
      throw new TypeError('sensitive proxy host failed');
    });

    await expect(
      provider.evolveWorld(requestFor('transport'), new AbortController().signal),
    ).rejects.toMatchObject({
      name: 'ProviderFailure',
      kind: 'unavailable',
      diagnostic: {
        stage: 'provider_transport',
        repairAttempted: false,
        initialIssue: 'Provider network request failed',
      },
    } satisfies Partial<ProviderFailure>);
  });

  it('classifies malformed successful JSON as an invalid response', async () => {
    const captured: unknown[] = [];
    const provider = providerWith(
      async () => Promise.resolve(new Response('{not-json', { status: 200 })),
      { write: (event) => captured.push(event) },
    );

    await expect(
      provider.evolveWorld(requestFor('invalid-json'), new AbortController().signal),
    ).rejects.toMatchObject({
      name: 'ProviderFailure',
      kind: 'invalid_response',
      diagnostic: {
        stage: 'json_decode',
        repairAttempted: true,
        initialIssue: 'Provider response body was not complete JSON',
        finalIssue: 'Provider response body was not complete JSON',
      },
    } satisfies Partial<ProviderFailure>);
    expect(captured).toEqual([
      expect.objectContaining({
        structuralAttempt: 1,
        stage: 'json_decode',
        payloadKind: 'http_body',
        rawResponse: '{not-json',
      }),
      expect.objectContaining({
        structuralAttempt: 2,
        stage: 'json_decode',
        payloadKind: 'http_body',
        rawResponse: '{not-json',
      }),
    ]);
  });
});

describe('DeepSeek fetch invocation', () => {
  it('calls an injected fetch transport without an object receiver', async () => {
    const receiverSensitiveFetcher = function (this: unknown): Promise<Response> {
      if (this !== undefined) throw new TypeError('Illegal invocation');
      return Promise.resolve(new Response(null, { status: 503 }));
    } as typeof fetch;
    const provider = providerWith(receiverSensitiveFetcher);

    await expect(
      provider.evolveWorld(requestFor('fetch-receiver'), new AbortController().signal),
    ).rejects.toMatchObject({
      name: 'ProviderFailure',
      kind: 'unavailable',
      diagnostic: {
        stage: 'provider_http',
        repairAttempted: false,
        initialIssue: 'Upstream HTTP status 503',
      },
    } satisfies Partial<ProviderFailure>);
  });
});
