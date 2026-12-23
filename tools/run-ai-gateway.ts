import { createAiGatewayHandler, createDeepSeekProvider } from '../apps/ai-gateway/src/index';
import { createAiGatewayHttpServer } from '../apps/ai-gateway/src/node-server';
import { readLocalAiConfig, resolveLocalAiConfigPath, type LocalAiConfig } from './local-ai-config';
import {
  createLocalAiFailureLogSink,
  createLocalGatewayLogSink,
  DEFAULT_LOCAL_AI_FAILURE_LOG_PATH,
  DEFAULT_LOCAL_GATEWAY_LOG_PATH,
} from './local-gateway-log';

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : process.argv[index + 1];
}

function configuredProvider(config: LocalAiConfig) {
  switch (config.provider) {
    case 'deepseek-compatible':
    case 'bailian-compatible':
      return createDeepSeekProvider({
        ...config,
        failureCaptureSink: createLocalAiFailureLogSink(),
      });
  }
}

async function main(): Promise<void> {
  const configPath = resolveLocalAiConfigPath(argument('config'));
  const config = await readLocalAiConfig(configPath);
  const port = Number(argument('port') ?? config.gatewayPort ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new RangeError('Invalid port');
  const origin = argument('origin') ?? 'http://127.0.0.1:5173';
  const handler = createAiGatewayHandler({
    provider: configuredProvider(config),
    clock: { nowMs: () => Date.now() },
    allowedOrigins: [origin],
    timeoutMs: 20_000,
    logSink: createLocalGatewayLogSink(),
  });
  const server = createAiGatewayHttpServer(handler);
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`AI gateway (${config.provider}) ready at http://127.0.0.1:${port}\n`);
    process.stdout.write(`AI gateway log: ${DEFAULT_LOCAL_GATEWAY_LOG_PATH}\n`);
    process.stdout.write(`Failed AI responses: ${DEFAULT_LOCAL_AI_FAILURE_LOG_PATH}\n`);
  });
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'AI gateway could not start';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
