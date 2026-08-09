import { parseAppConfig, type AppConfig, type AppEnvironment } from '@longzhong/config';

declare const __LONGZHONG_APP_ENVIRONMENT__: AppEnvironment;
declare const __LONGZHONG_AI_GATEWAY_URL__: string | null;

function injectedGatewayUrl(): string | null {
  return typeof __LONGZHONG_AI_GATEWAY_URL__ === 'string'
    ? __LONGZHONG_AI_GATEWAY_URL__.trim() || null
    : null;
}

export function createGameWebConfig(
  environment: AppEnvironment = __LONGZHONG_APP_ENVIRONMENT__,
  gatewayUrl: string | null = injectedGatewayUrl(),
): AppConfig {
  return parseAppConfig({
    schemaVersion: 1,
    environment,
    debugEnabled: environment === 'development',
    telemetryEnabled: false,
    saveNamespace: `longzhong:${environment}:game-web`,
    ai:
      gatewayUrl === null
        ? {
            mode: environment === 'development' || environment === 'preview' ? 'mock' : 'disabled',
          }
        : { mode: 'live', gatewayUrl },
    community: { enabled: false },
  });
}
