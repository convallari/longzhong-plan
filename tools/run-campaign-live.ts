import { spawn, type ChildProcess } from 'node:child_process';
import { connect, createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readLocalAiConfig, resolveLocalAiConfigPath } from './local-ai-config';

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DEFAULT_GATEWAY_PORT = 8787;
const DEFAULT_WEB_PORT = 5173;
const GATEWAY_FALLBACK_COUNT = 10;

export interface CampaignLiveEndpoints {
  gatewayPort: number;
  gatewayUrl: string;
  origin: string;
  webPort: number;
}

function argument(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(`--${name}`);
  return index < 0 ? undefined : argv[index + 1];
}

export function validCampaignLivePort(raw: string | number, name: string): number {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new RangeError(`${name} is invalid`);
  }
  return port;
}

export function campaignLiveEndpoints(gatewayPort: number, webPort: number): CampaignLiveEndpoints {
  return {
    gatewayPort,
    gatewayUrl: `http://127.0.0.1:${gatewayPort}`,
    origin: `http://127.0.0.1:${webPort}`,
    webPort,
  };
}

function portAvailable(port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE' || error.code === 'EACCES') {
        resolve(false);
        return;
      }
      reject(error);
    });
    server.once('listening', () => {
      server.close((error) => (error ? reject(error) : resolve(true)));
    });
    server.listen(port, '127.0.0.1');
  });
}

export async function chooseGatewayPort(
  preferredPort: number,
  strict: boolean,
  available: (port: number) => Promise<boolean> = portAvailable,
): Promise<number> {
  const candidateCount = strict ? 1 : GATEWAY_FALLBACK_COUNT;
  for (let offset = 0; offset < candidateCount; offset += 1) {
    const candidate = preferredPort + offset;
    if (candidate <= 65_535 && (await available(candidate))) return candidate;
  }
  const range = strict
    ? String(preferredPort)
    : `${preferredPort}-${Math.min(preferredPort + candidateCount - 1, 65_535)}`;
  throw new Error(`AI 网关端口 ${range} 已被占用；请关闭旧进程或指定 --gateway-port。`);
}

function terminate(child: ChildProcess | undefined): void {
  if (child?.exitCode === null && child.signalCode === null) child.kill();
}

function waitUntilListening(port: number, timeoutMs = 10_000): Promise<void> {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = (): void => {
      const socket = connect({ host: '127.0.0.1', port });
      socket.setTimeout(500);
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      const retry = (): void => {
        socket.destroy();
        if (Date.now() - startedAt >= timeoutMs) {
          reject(new Error(`AI 网关在 ${timeoutMs}ms 内没有开始监听。`));
          return;
        }
        setTimeout(attempt, 100);
      };
      socket.once('error', retry);
      socket.once('timeout', retry);
    };
    attempt();
  });
}

function exitFailure(child: ChildProcess, label: string): Promise<never> {
  return new Promise((_, reject) => {
    child.once('exit', (code) => reject(new Error(`${label}提前退出（${code ?? 1}）。`)));
  });
}

function spawnGateway(configPath: string, endpoints: CampaignLiveEndpoints): ChildProcess {
  const tsxCli = path.join(PROJECT_ROOT, 'node_modules/tsx/dist/cli.mjs');
  return spawn(
    process.execPath,
    [
      tsxCli,
      path.join(PROJECT_ROOT, 'tools/run-ai-gateway.ts'),
      '--config',
      configPath,
      '--port',
      String(endpoints.gatewayPort),
      '--origin',
      endpoints.origin,
    ],
    { cwd: PROJECT_ROOT, stdio: 'inherit' },
  );
}

function spawnWeb(endpoints: CampaignLiveEndpoints): ChildProcess {
  const viteCli = path.join(PROJECT_ROOT, 'node_modules/vite/bin/vite.js');
  return spawn(
    process.execPath,
    [
      viteCli,
      '--configLoader',
      'runner',
      '--host',
      '127.0.0.1',
      '--port',
      String(endpoints.webPort),
      '--strictPort',
    ],
    {
      cwd: path.join(PROJECT_ROOT, 'apps/game-web'),
      env: { ...process.env, LONGZHONG_AI_GATEWAY_URL: endpoints.gatewayUrl },
      stdio: 'inherit',
    },
  );
}

async function runCampaignLive(argv: readonly string[]): Promise<void> {
  const configPath = resolveLocalAiConfigPath(argument(argv, 'config'));
  const config = await readLocalAiConfig(configPath);
  const requestedGatewayPort = validCampaignLivePort(
    argument(argv, 'gateway-port') ?? config.gatewayPort ?? DEFAULT_GATEWAY_PORT,
    'gatewayPort',
  );
  const webPort = validCampaignLivePort(argument(argv, 'web-port') ?? DEFAULT_WEB_PORT, 'webPort');
  if (!(await portAvailable(webPort))) {
    throw new Error(`网页端口 ${webPort} 已被占用；请关闭旧网页服务后重试。`);
  }
  const gatewayPort = await chooseGatewayPort(
    requestedGatewayPort,
    argument(argv, 'gateway-port') !== undefined,
  );
  const endpoints = campaignLiveEndpoints(gatewayPort, webPort);
  if (gatewayPort !== requestedGatewayPort) {
    process.stdout.write(
      `默认网关端口 ${requestedGatewayPort} 已占用，已安全改用 ${gatewayPort}；网页地址与存档来源不变。\n`,
    );
  }

  let gateway: ChildProcess | undefined;
  let web: ChildProcess | undefined;
  let stopping = false;
  const stop = (exitCode: number): void => {
    if (stopping) return;
    stopping = true;
    terminate(gateway);
    terminate(web);
    process.exitCode = exitCode;
  };

  try {
    gateway = spawnGateway(configPath, endpoints);
    await Promise.race([
      waitUntilListening(endpoints.gatewayPort),
      exitFailure(gateway, 'AI 网关'),
    ]);
    web = spawnWeb(endpoints);
    process.stdout.write(
      `六幕现场已连接 ${config.provider}: ${endpoints.origin} -> ${endpoints.gatewayUrl}\n`,
    );
    process.once('SIGINT', () => stop(0));
    process.once('SIGTERM', () => stop(0));
    const [code] = await Promise.race([
      new Promise<[number | null]>((resolve) => gateway?.once('exit', (value) => resolve([value]))),
      new Promise<[number | null]>((resolve) => web?.once('exit', (value) => resolve([value]))),
    ]);
    stop(code ?? 1);
  } catch (error) {
    stop(1);
    throw error;
  }
}

export function runCampaignLiveCli(argv: readonly string[]): void {
  void runCampaignLive(argv).catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : '六幕现场启动失败'}\n`);
    process.exitCode = 1;
  });
}

const directEntry = process.argv[1] ? path.resolve(process.argv[1]) : undefined;
if (directEntry === fileURLToPath(import.meta.url)) {
  runCampaignLiveCli(process.argv.slice(2));
}
