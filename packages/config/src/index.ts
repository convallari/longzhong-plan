import {
  assertExactKeys,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from '@longzhong/contracts';

export const APP_CONFIG_SCHEMA_VERSION = 1 as const;
export const APP_ENVIRONMENTS = ['development', 'test', 'preview', 'production'] as const;
export const AI_MODES = ['disabled', 'live'] as const;

export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];
export type AiMode = (typeof AI_MODES)[number];

export interface AppConfig {
  readonly schemaVersion: typeof APP_CONFIG_SCHEMA_VERSION;
  readonly environment: AppEnvironment;
  readonly debugEnabled: boolean;
  readonly telemetryEnabled: boolean;
  readonly saveNamespace: string;
  readonly ai: {
    readonly mode: AiMode;
    readonly gatewayUrl?: string;
  };
  readonly community: {
    readonly enabled: boolean;
    readonly apiUrl?: string;
  };
  readonly miniGame: {
    readonly enabled: boolean;
    readonly url?: string;
    readonly allowedOrigin?: string;
  };
}

function parseEndpoint(value: unknown, context: string, environment: AppEnvironment): string {
  const text = readString(value, context, { maxLength: 2_048 });
  let url: URL;

  try {
    url = new URL(text);
  } catch {
    throw new TypeError(`${context} must be an absolute URL`);
  }

  if (url.username || url.password) {
    throw new TypeError(`${context} must not contain credentials`);
  }

  const localDevelopment =
    environment === 'development' &&
    url.protocol === 'http:' &&
    (url.hostname === '127.0.0.1' || url.hostname === 'localhost');

  if (url.protocol !== 'https:' && !localDevelopment) {
    throw new TypeError(`${context} must use HTTPS outside local development`);
  }

  return url.toString().replace(/\/$/, '');
}

function parseAi(value: unknown, environment: AppEnvironment): AppConfig['ai'] {
  const object = readObject(value, 'AppConfig.ai');
  assertExactKeys(object, ['mode', 'gatewayUrl'], 'AppConfig.ai');
  const mode = readEnum(object.mode, AI_MODES, 'AppConfig.ai.mode');

  if (environment === 'test' && mode === 'live') {
    throw new TypeError('Test environment cannot use live AI');
  }
  if (mode !== 'live' && object.gatewayUrl !== undefined) {
    throw new TypeError('AppConfig.ai.gatewayUrl is only allowed in live mode');
  }
  if (mode === 'live' && object.gatewayUrl === undefined) {
    throw new TypeError('Live AI requires AppConfig.ai.gatewayUrl');
  }

  return mode === 'live'
    ? { mode, gatewayUrl: parseEndpoint(object.gatewayUrl, 'AppConfig.ai.gatewayUrl', environment) }
    : { mode };
}

function parseCommunity(value: unknown, environment: AppEnvironment): AppConfig['community'] {
  const object = readObject(value, 'AppConfig.community');
  assertExactKeys(object, ['enabled', 'apiUrl'], 'AppConfig.community');
  const enabled = readBoolean(object.enabled, 'AppConfig.community.enabled');

  if (environment === 'test' && enabled) {
    throw new TypeError('Test environment cannot enable the live community service');
  }
  if (!enabled && object.apiUrl !== undefined) {
    throw new TypeError('AppConfig.community.apiUrl is only allowed when enabled');
  }
  if (enabled && object.apiUrl === undefined) {
    throw new TypeError('Enabled community service requires AppConfig.community.apiUrl');
  }

  return enabled
    ? { enabled, apiUrl: parseEndpoint(object.apiUrl, 'AppConfig.community.apiUrl', environment) }
    : { enabled };
}

function parseMiniGame(value: unknown, environment: AppEnvironment): AppConfig['miniGame'] {
  if (value === undefined) return { enabled: false };
  const object = readObject(value, 'AppConfig.miniGame');
  assertExactKeys(object, ['enabled', 'url'], 'AppConfig.miniGame');
  const enabled = readBoolean(object.enabled, 'AppConfig.miniGame.enabled');
  if (environment === 'test' && enabled) {
    throw new TypeError('Test environment cannot enable the live mini-game');
  }
  if (!enabled && object.url !== undefined) {
    throw new TypeError('AppConfig.miniGame.url is only allowed when enabled');
  }
  if (!enabled) return { enabled: false };
  if (object.url === undefined)
    throw new TypeError('Enabled mini-game requires AppConfig.miniGame.url');
  const url = parseEndpoint(object.url, 'AppConfig.miniGame.url', environment);
  return { enabled: true, url, allowedOrigin: new URL(url).origin };
}

export function parseAppConfig(value: unknown): AppConfig {
  const object = readObject(value, 'AppConfig');
  assertExactKeys(
    object,
    [
      'schemaVersion',
      'environment',
      'debugEnabled',
      'telemetryEnabled',
      'saveNamespace',
      'ai',
      'community',
      'miniGame',
    ],
    'AppConfig',
  );

  const version = readInteger(object.schemaVersion, 'AppConfig.schemaVersion');
  if (version !== APP_CONFIG_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported AppConfig schema version: ${version}`);
  }

  const environment = readEnum(object.environment, APP_ENVIRONMENTS, 'AppConfig.environment');
  const debugEnabled = readBoolean(object.debugEnabled, 'AppConfig.debugEnabled');
  if ((environment === 'preview' || environment === 'production') && debugEnabled) {
    throw new TypeError(`${environment} environment cannot enable debug capabilities`);
  }

  const saveNamespace = readString(object.saveNamespace, 'AppConfig.saveNamespace', {
    maxLength: 120,
  });
  if (!saveNamespace.startsWith(`longzhong:${environment}:`)) {
    throw new TypeError('AppConfig.saveNamespace must be isolated by environment');
  }

  return {
    schemaVersion: APP_CONFIG_SCHEMA_VERSION,
    environment,
    debugEnabled,
    telemetryEnabled: readBoolean(object.telemetryEnabled, 'AppConfig.telemetryEnabled'),
    saveNamespace,
    ai: parseAi(object.ai, environment),
    community: parseCommunity(object.community, environment),
    miniGame: parseMiniGame(object.miniGame, environment),
  };
}
