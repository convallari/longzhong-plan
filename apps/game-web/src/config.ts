import { parseAppConfig, type AppConfig, type AppEnvironment } from '@longzhong/config';

declare const __LONGZHONG_APP_ENVIRONMENT__: AppEnvironment;

export function createGameWebConfig(
  environment: AppEnvironment = __LONGZHONG_APP_ENVIRONMENT__,
): AppConfig {
  return parseAppConfig({
    schemaVersion: 1,
    environment,
    debugEnabled: environment === 'development',
    telemetryEnabled: false,
    saveNamespace: `longzhong:${environment}:game-web`,
    ai: { mode: environment === 'development' || environment === 'preview' ? 'mock' : 'disabled' },
    community: { enabled: false },
  });
}
