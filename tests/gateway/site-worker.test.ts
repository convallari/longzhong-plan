import { describe, expect, it, vi } from 'vitest';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

import {
  createSiteWorker,
  type SiteWorkerEnvironment,
} from '../../apps/ai-gateway/src/site-worker';

function environment(): SiteWorkerEnvironment {
  return {
    ASSETS: {
      fetch: vi.fn(async () => new Response('game shell', { status: 200 })),
    },
    DASHSCOPE_API_KEY: 'test-secret-key',
    DASHSCOPE_MODEL: 'test-model',
  };
}

describe('Sites worker', () => {
  it('serves the built game for non-gateway requests', async () => {
    const env = environment();
    const gatewayFactory = vi.fn();
    const worker = createSiteWorker(gatewayFactory);

    const response = await worker.fetch(new Request('https://game.example.test/'), env);

    expect(await response.text()).toBe('game shell');
    expect(env.ASSETS.fetch).toHaveBeenCalledOnce();
    expect(gatewayFactory).not.toHaveBeenCalled();
  });

  it('keeps AI calls on the exact site origin and reuses one gateway', async () => {
    const env = environment();
    const gateway = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    const gatewayFactory = vi.fn(() => gateway);
    const worker = createSiteWorker(gatewayFactory);
    const request = new Request('https://game.example.test/v1/ai/scene-arbitration', {
      method: 'POST',
      headers: { origin: 'https://game.example.test' },
    });

    await worker.fetch(request, env);
    await worker.fetch(request.clone(), env);

    expect(gatewayFactory).toHaveBeenCalledOnce();
    expect(gatewayFactory).toHaveBeenCalledWith(env, 'https://game.example.test');
    expect(gateway).toHaveBeenCalledTimes(2);
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('fails visibly without exposing a missing production secret', async () => {
    const { DASHSCOPE_API_KEY: _secret, ...env } = environment();
    void _secret;
    const worker = createSiteWorker();

    const response = await worker.fetch(
      new Request('https://game.example.test/v1/ai/world-evolution', { method: 'POST' }),
      env,
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: { code: 'gateway_not_configured' } });
  });
});

describe('Public demo provider failures', () => {
  it.each([
    [403, 'AllocationQuota.FreeTierOnly', 'provider_quota_exhausted'],
    [429, 'insufficient_quota', 'provider_quota_exhausted'],
    [402, 'payment_required', 'provider_quota_exhausted'],
    [403, 'access_denied', 'provider_access_denied'],
    [429, 'rate_limit_exceeded', 'provider_rate_limited'],
  ] as const)(
    'distinguishes %s %s without leaking upstream text',
    async (status, code, expected) => {
      const upstream = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
        Response.json({ error: { code, message: 'private upstream message' } }, { status }),
      );
      vi.stubGlobal('fetch', upstream);
      try {
        const origin = 'https://game.example.test';
        const body = buildAct3WorldEvolutionRequest(
          createAct3WorldInitialState(),
          'request.site.failure',
          'liu-bei',
        );
        const result = await createSiteWorker().fetch(
          new Request(origin + '/v1/ai/world-evolution', {
            method: 'POST',
            headers: { origin, 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }),
          environment(),
        );
        expect(upstream).toHaveBeenCalledOnce();
        const [url, init] = upstream.mock.calls[0]!;
        expect(url).toBe('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions');
        expect(JSON.parse(String(init.body))).toMatchObject({
          model: 'test-model',
          enable_thinking: false,
          response_format: { type: 'json_object' },
        });
        const response = await result.text();
        expect(response).not.toMatch(/private upstream message|test-secret-key/);
        expect(JSON.parse(response)).toMatchObject({ error: { code: expected } });
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});
