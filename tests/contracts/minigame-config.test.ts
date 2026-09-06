import { describe, expect, it } from 'vitest';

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

describe('mini-game artifact config', () => {
  it('keeps the artifact disabled when no URL is supplied', () => {
    expect(parseAppConfig(developmentConfig()).miniGame).toEqual({ enabled: false });
  });

  it('accepts an HTTPS artifact and derives its allowed origin', () => {
    const config = parseAppConfig({
      ...developmentConfig(),
      miniGame: { enabled: true, url: 'https://mini.example.invalid/jieting/' },
    });
    expect(config.miniGame).toEqual({
      enabled: true,
      url: 'https://mini.example.invalid/jieting',
      allowedOrigin: 'https://mini.example.invalid',
    });
  });

  it('does not allow a live artifact in deterministic tests', () => {
    expect(() =>
      parseAppConfig({
        ...developmentConfig(),
        environment: 'test',
        debugEnabled: false,
        saveNamespace: 'longzhong:test:v1',
        miniGame: { enabled: true, url: 'https://mini.example.invalid/jieting' },
      }),
    ).toThrow(/cannot enable the live mini-game/);
  });
});
