import { describe, expect, it, vi } from 'vitest';

import {
  createSiteWorker,
  type SiteWorkerEnvironment,
} from '../../apps/ai-gateway/src/site-worker';

function environment(): SiteWorkerEnvironment {
  return {
    ASSETS: {
      fetch: vi.fn(async () => new Response('game shell', { status: 200 })),
    },
    DEEPSEEK_API_KEY: 'test-secret-key',
    DEEPSEEK_BASE_URL: 'https://provider.example.invalid',
    DEEPSEEK_MODEL: 'test-model',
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
    const { DEEPSEEK_API_KEY: _secret, ...env } = environment();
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
