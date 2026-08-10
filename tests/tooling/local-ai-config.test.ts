import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  DEFAULT_LOCAL_AI_CONFIG_PATH,
  parseLocalAiConfig,
  resolveLocalAiConfigPath,
} from '../../tools/local-ai-config';

describe('local AI provider config', () => {
  it('uses an ignored project-local file when no override is supplied', () => {
    expect(DEFAULT_LOCAL_AI_CONFIG_PATH).toBe(
      path.resolve(import.meta.dirname, '../../.local/ai-provider.json'),
    );
    expect(resolveLocalAiConfigPath(undefined)).toBe(DEFAULT_LOCAL_AI_CONFIG_PATH);
  });

  it('keeps an explicit config path injectable', () => {
    expect(resolveLocalAiConfigPath('./outside/provider.json')).toBe(
      path.resolve('./outside/provider.json'),
    );
  });

  it('parses a provider-discriminated DeepSeek-compatible config', () => {
    expect(
      parseLocalAiConfig({
        provider: 'deepseek-compatible',
        apiKey: 'secret-key-value',
        baseUrl: 'https://api.example.invalid/v1',
        model: 'example-model',
        gatewayPort: 9_001,
      }),
    ).toEqual({
      provider: 'deepseek-compatible',
      apiKey: 'secret-key-value',
      baseUrl: 'https://api.example.invalid/v1',
      model: 'example-model',
      gatewayPort: 9_001,
    });
  });

  it('accepts the old project shape while normalizing the provider discriminator', () => {
    expect(
      parseLocalAiConfig({
        apiKey: 'legacy-secret-key',
        baseUrl: 'https://api.example.invalid/v1',
        model: 'legacy-model',
        companionApiKey: 'ignored-by-importer',
      }).provider,
    ).toBe('deepseek-compatible');
  });

  it('rejects unsupported providers instead of silently changing adapters', () => {
    expect(() =>
      parseLocalAiConfig({
        provider: 'unknown-provider',
        apiKey: 'secret-key-value',
        baseUrl: 'https://api.example.invalid/v1',
        model: 'example-model',
      }),
    ).toThrow(/unsupported provider/i);
  });
});
