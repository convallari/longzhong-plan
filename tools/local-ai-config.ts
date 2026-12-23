import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_LOCAL_AI_CONFIG_PATH = fileURLToPath(
  new URL('../.local/ai-provider.json', import.meta.url),
);

export interface DeepSeekCompatibleLocalConfig {
  readonly provider: 'deepseek-compatible';
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly gatewayPort?: number;
}

export interface BailianCompatibleLocalConfig {
  readonly provider: 'bailian-compatible';
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
  readonly gatewayPort?: number;
}

export type LocalAiConfig = DeepSeekCompatibleLocalConfig | BailianCompatibleLocalConfig;

function requiredText(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`Local AI config requires ${name}`);
  }
  return value.trim();
}

function optionalPort(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 65_535) {
    throw new RangeError('Local AI config gatewayPort is invalid');
  }
  return value as number;
}

export function parseLocalAiConfig(value: unknown): LocalAiConfig {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('Local AI config must be a JSON object');
  }
  const object = value as Record<string, unknown>;
  const provider = object.provider ?? 'deepseek-compatible';
  if (provider !== 'deepseek-compatible' && provider !== 'bailian-compatible') {
    throw new TypeError(`Unsupported provider: ${String(provider)}`);
  }
  const gatewayPort = optionalPort(object.gatewayPort);
  return {
    provider,
    apiKey: requiredText(object.apiKey, 'apiKey'),
    baseUrl: requiredText(object.baseUrl, 'baseUrl'),
    model: requiredText(object.model, 'model'),
    ...(gatewayPort === undefined ? {} : { gatewayPort }),
  };
}

export function resolveLocalAiConfigPath(override: string | undefined): string {
  return override === undefined ? DEFAULT_LOCAL_AI_CONFIG_PATH : path.resolve(override);
}

export async function readLocalAiConfig(configPath: string): Promise<LocalAiConfig> {
  return parseLocalAiConfig(JSON.parse(await readFile(configPath, 'utf8')));
}
