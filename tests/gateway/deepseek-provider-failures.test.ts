import { describe, expect, it } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { ProviderFailure } from '../../apps/ai-gateway/src/provider-failure';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function providerWith(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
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
    const provider = providerWith(async () =>
      Promise.resolve(new Response('{not-json', { status: 200 })),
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
  });
});
