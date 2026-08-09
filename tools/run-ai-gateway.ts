import { readFile } from 'node:fs/promises';

import { createAiGatewayHandler, createDeepSeekProvider } from '../apps/ai-gateway/src/index';
import { createAiGatewayHttpServer } from '../apps/ai-gateway/src/node-server';

interface LocalProviderConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
}

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : process.argv[index + 1];
}

function requiredText(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`Local provider config requires ${name}`);
  }
  return value.trim();
}

async function providerConfig(path: string): Promise<LocalProviderConfig> {
  const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('Local provider config must be a JSON object');
  }
  const object = parsed as Record<string, unknown>;
  return {
    apiKey: requiredText(object.apiKey, 'apiKey'),
    baseUrl: requiredText(object.baseUrl, 'baseUrl'),
    model: requiredText(object.model, 'model'),
  };
}

async function main(): Promise<void> {
  const configPath = argument('config');
  if (configPath === undefined) {
    throw new TypeError('Usage: npm run dev:ai-gateway -- --config <local-json> [--port 8787]');
  }
  const port = Number(argument('port') ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new RangeError('Invalid port');
  const origin = argument('origin') ?? 'http://127.0.0.1:5173';
  const provider = await providerConfig(configPath);
  const handler = createAiGatewayHandler({
    provider: createDeepSeekProvider(provider),
    clock: { nowMs: () => Date.now() },
    allowedOrigins: [origin],
    timeoutMs: 20_000,
  });
  const server = createAiGatewayHttpServer(handler);
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`AI gateway ready at http://127.0.0.1:${port}\n`);
  });
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'AI gateway could not start';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
