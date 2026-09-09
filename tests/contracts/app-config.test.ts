import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { readBuildEnvironmentValue } from '../../packages/config/src/build-environment';
import { parseAppConfig } from '../../packages/config/src/index';

function developmentConfig(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    environment: 'development',
    debugEnabled: true,
    telemetryEnabled: false,
    saveNamespace: 'longzhong:development:v1',
    ai: { mode: 'disabled' },
    community: { enabled: false },
  };
}

describe('application environment config', () => {
  it('injects the browser environment before player modules execute', () => {
    const viteConfig = readFileSync(
      new URL('../../apps/game-web/vite.config.ts', import.meta.url),
      'utf8',
    );
    expect(viteConfig).toContain('transformIndexHtml()');
    expect(viteConfig).toContain('globalThis.__LONGZHONG_APP_ENVIRONMENT__=');
    expect(viteConfig).toContain('globalThis.__LONGZHONG_AI_GATEWAY_URL__=');
    expect(viteConfig).toContain("mode === 'site' ? 'production'");
    expect(viteConfig).toContain("mode === 'site' ? 'globalThis.location.origin'");
    expect(viteConfig).toContain("mode === 'site'");
    expect(viteConfig).toContain("'../../dist/client'");
    expect(viteConfig).not.toContain('define:');
  });

  it('reads the browser AI gateway value from the injected global', () => {
    const gameWebConfig = readFileSync(
      new URL('../../apps/game-web/src/config.ts', import.meta.url),
      'utf8',
    );
    expect(gameWebConfig).toContain('globalThis.__LONGZHONG_APP_ENVIRONMENT__');
    expect(gameWebConfig).toContain('globalThis.__LONGZHONG_AI_GATEWAY_URL__');
  });

  it('reads only an explicit build environment key and normalizes empty values', () => {
    expect(readBuildEnvironmentValue('LONGZHONG_AI_GATEWAY_URL', {})).toBeNull();
    expect(
      readBuildEnvironmentValue('LONGZHONG_AI_GATEWAY_URL', {
        LONGZHONG_AI_GATEWAY_URL: '  https://ai.example.invalid/  ',
      }),
    ).toBe('https://ai.example.invalid/');
  });
});

describe('application environment config validation', () => {
  it('accepts isolated development config', () => {
    const config = parseAppConfig(developmentConfig());
    expect(config.environment).toBe('development');
    expect(config.ai.mode).toBe('disabled');
  });

  it('rejects debug capabilities in production', () => {
    expect(() =>
      parseAppConfig({
        ...developmentConfig(),
        environment: 'production',
        saveNamespace: 'longzhong:production:v1',
      }),
    ).toThrow(/cannot enable debug/);
  });

  it('rejects namespace reuse across environments', () => {
    expect(() =>
      parseAppConfig({
        ...developmentConfig(),
        environment: 'test',
        saveNamespace: 'longzhong:development:v1',
      }),
    ).toThrow(/isolated/);
  });

  it('rejects live external services in deterministic tests', () => {
    expect(() =>
      parseAppConfig({
        ...developmentConfig(),
        environment: 'test',
        saveNamespace: 'longzhong:test:v1',
        ai: { mode: 'live', gatewayUrl: 'https://ai.example.invalid' },
      }),
    ).toThrow(/cannot use live AI/);
  });

  it('rejects secrets and unknown fields', () => {
    expect(() => parseAppConfig({ ...developmentConfig(), apiKey: 'must-not-be-here' })).toThrow(
      /unknown fields/,
    );
  });

  it('requires HTTPS outside local development', () => {
    expect(() =>
      parseAppConfig({
        ...developmentConfig(),
        environment: 'preview',
        debugEnabled: false,
        saveNamespace: 'longzhong:preview:v1',
        ai: { mode: 'live', gatewayUrl: 'http://preview.example.invalid' },
      }),
    ).toThrow(/HTTPS/);
  });
});
