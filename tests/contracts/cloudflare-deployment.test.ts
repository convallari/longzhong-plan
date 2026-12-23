import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface WranglerConfig {
  readonly name?: string;
  readonly main?: string;
  readonly workers_dev?: boolean;
  readonly preview_urls?: boolean;
  readonly assets?: {
    readonly directory?: string;
    readonly binding?: string;
    readonly not_found_handling?: string;
    readonly run_worker_first?: readonly string[];
  };
  readonly observability?: {
    readonly enabled?: boolean;
    readonly logs?: {
      readonly invocation_logs?: boolean;
      readonly head_sampling_rate?: number;
    };
  };
  readonly vars?: Record<string, string>;
}

function wranglerConfig(): WranglerConfig {
  const source = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
  return JSON.parse(source.replace(/,\s*([}\]])/g, '$1')) as WranglerConfig;
}

describe('Cloudflare collaboration deployment', () => {
  it('serves the production player and AI gateway from one Worker', () => {
    const config = wranglerConfig();

    expect(config.name).toBe('longzhong-playable');
    expect(config.main).toBe('apps/ai-gateway/src/site-worker.ts');
    expect(config.workers_dev).toBe(true);
    expect(config.preview_urls).toBe(false);
    expect(config.assets).toEqual({
      directory: './dist/client',
      binding: 'ASSETS',
      not_found_handling: 'single-page-application',
      run_worker_first: ['/v1/ai/*'],
    });
  });

  it('keeps provider configuration out of committed deployment config', () => {
    const config = wranglerConfig();
    const source = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');

    expect(config.vars).toBeUndefined();
    expect(source).not.toContain('DEEPSEEK_API_KEY');
    expect(source).not.toContain('DEEPSEEK_BASE_URL');
    expect(source).not.toContain('DEEPSEEK_MODEL');
    expect(source).not.toContain('DASHSCOPE_API_KEY');
    expect(source).not.toContain('DASHSCOPE_MODEL');
  });

  it('captures invocation and bounded gateway outcome logs for live diagnosis', () => {
    const config = wranglerConfig();
    const workerSource = readFileSync(
      new URL('../../apps/ai-gateway/src/site-worker.ts', import.meta.url),
      'utf8',
    );

    expect(config.observability).toEqual({
      enabled: true,
      logs: { invocation_logs: true, head_sampling_rate: 1 },
    });
    expect(workerSource).toContain('productionGatewayLogSink');
    expect(workerSource).not.toContain('rawResponse');
  });

  it('exposes separate build and deploy commands for reviewable releases', () => {
    const packageJson = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as { scripts?: Record<string, string> };

    expect(packageJson.scripts?.['build:cloudflare']).toContain('--mode site');
    expect(packageJson.scripts?.['deploy:cloudflare']).toBe(
      'npm run build:cloudflare && wrangler deploy',
    );
  });
});
