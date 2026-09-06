import { parseAppConfig, type AppConfig, type AppEnvironment } from '@longzhong/config';

declare global {
  // Assigned before player modules execute by Vite; tests and non-player importers see no values.
  var __LONGZHONG_APP_ENVIRONMENT__: AppEnvironment | undefined;
  var __LONGZHONG_AI_GATEWAY_URL__: string | null | undefined;
  var __LONGZHONG_MINIGAME_URL__: string | null | undefined;
}

export function createGameWebConfig(
  environment: AppEnvironment = globalThis.__LONGZHONG_APP_ENVIRONMENT__ ?? 'test',
  gatewayUrl: string | null = globalThis.__LONGZHONG_AI_GATEWAY_URL__ ?? null,
  minigameUrl: string | null = globalThis.__LONGZHONG_MINIGAME_URL__ ?? null,
): AppConfig {
  return parseAppConfig({
    schemaVersion: 1,
    environment,
    debugEnabled: environment === 'development',
    telemetryEnabled: false,
    saveNamespace: `longzhong:${environment}:game-web`,
    ai: gatewayUrl === null ? { mode: 'disabled' } : { mode: 'live', gatewayUrl },
    community: { enabled: false },
    miniGame: minigameUrl === null ? { enabled: false } : { enabled: true, url: minigameUrl },
  });
}
