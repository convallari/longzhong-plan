import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readLocalAiConfig, resolveLocalAiConfigPath } from './local-ai-config';

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : process.argv[index + 1];
}

function validPort(raw: string | number, name: string): number {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new RangeError(`${name} is invalid`);
  }
  return port;
}

function terminate(child: ChildProcess): void {
  if (child.exitCode === null && child.signalCode === null) child.kill();
}

async function main(): Promise<void> {
  const configPath = resolveLocalAiConfigPath(argument('config'));
  const config = await readLocalAiConfig(configPath);
  const gatewayPort = validPort(
    argument('gateway-port') ?? config.gatewayPort ?? 8787,
    'gatewayPort',
  );
  const webPort = validPort(argument('web-port') ?? 5173, 'webPort');
  const origin = `http://127.0.0.1:${webPort}`;
  const gatewayUrl = `http://127.0.0.1:${gatewayPort}`;
  const tsxCli = path.join(PROJECT_ROOT, 'node_modules/tsx/dist/cli.mjs');
  const viteCli = path.join(PROJECT_ROOT, 'node_modules/vite/bin/vite.js');
  const gateway = spawn(
    process.execPath,
    [
      tsxCli,
      path.join(PROJECT_ROOT, 'tools/run-ai-gateway.ts'),
      '--config',
      configPath,
      '--port',
      String(gatewayPort),
      '--origin',
      origin,
    ],
    { cwd: PROJECT_ROOT, stdio: 'inherit' },
  );
  const web = spawn(
    process.execPath,
    [
      viteCli,
      '--configLoader',
      'runner',
      '--host',
      '127.0.0.1',
      '--port',
      String(webPort),
      '--strictPort',
    ],
    {
      cwd: path.join(PROJECT_ROOT, 'apps/game-web'),
      env: { ...process.env, LONGZHONG_AI_GATEWAY_URL: gatewayUrl },
      stdio: 'inherit',
    },
  );
  let stopping = false;
  const stop = (exitCode: number): void => {
    if (stopping) return;
    stopping = true;
    terminate(gateway);
    terminate(web);
    process.exitCode = exitCode;
  };
  gateway.once('exit', (code) => stop(code ?? 1));
  web.once('exit', (code) => stop(code ?? 1));
  process.once('SIGINT', () => stop(0));
  process.once('SIGTERM', () => stop(0));
  process.stdout.write(`Starting Act 3 with ${config.provider}: ${origin} -> ${gatewayUrl}\n`);
  await new Promise<void>((resolve) => {
    gateway.once('close', resolve);
    web.once('close', resolve);
  });
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Live Act 3 startup failed'}\n`);
  process.exitCode = 1;
});
