import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const gatewayPort = Number(process.env.LONGZHONG_E2E_GATEWAY_PORT ?? '8798');
const webPort = Number(process.env.LONGZHONG_E2E_WEB_PORT ?? '4198');
const origin = `http://127.0.0.1:${webPort}`;
const gatewayUrl = `http://127.0.0.1:${gatewayPort}`;
const session = `six-act-campaign-${Date.now()}-${process.pid}`;
const artifacts = join(root, 'output', 'playwright', 'six-act-campaign-20260814');
const node = process.execPath;
const npxCommand =
  process.platform === 'win32'
    ? {
        command: node,
        prefix: [join(dirname(node), 'node_modules', 'npm', 'bin', 'npx-cli.js')],
      }
    : { command: 'npx', prefix: [] };
const children: ChildProcess[] = [];

function start(
  command: string,
  args: readonly string[],
  environment: NodeJS.ProcessEnv,
): ChildProcess {
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...environment },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  child.stdout?.on('data', (chunk) => process.stdout.write(chunk));
  child.stderr?.on('data', (chunk) => process.stderr.write(chunk));
  children.push(child);
  return child;
}

async function waitUntilReachable(url: string, child: ChildProcess): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Server exited before ${url} was reachable`);
    try {
      await fetch(url);
      return;
    } catch {
      // The server has not bound its port yet.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function playwright(args: readonly string[], timeout = 180_000) {
  const result = spawnSync(
    npxCommand.command,
    [
      ...npxCommand.prefix,
      '--yes',
      '--package',
      '@playwright/cli',
      'playwright-cli',
      `-s=${session}`,
      ...args,
    ],
    {
      cwd: root,
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      env: process.env,
    },
  );
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) throw new Error(`playwright-cli ${args[0]} failed (${result.status})`);
  return result.stdout;
}

async function main(): Promise<void> {
  mkdirSync(artifacts, { recursive: true });
  const gateway = start(
    node,
    [join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'tools/run-campaign-e2e-gateway.ts'],
    {
      LONGZHONG_E2E_GATEWAY_PORT: String(gatewayPort),
      LONGZHONG_E2E_WEB_ORIGIN: origin,
      LONGZHONG_E2E_FAIL_RECAP_ONCE_FOR_ACT: 'act2.xushu-departure',
    },
  );
  const web = start(
    node,
    [
      join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
      'apps/game-web',
      '--host',
      '127.0.0.1',
      '--port',
      String(webPort),
      '--strictPort',
    ],
    { LONGZHONG_AI_GATEWAY_URL: gatewayUrl },
  );
  await Promise.all([waitUntilReachable(gatewayUrl, gateway), waitUntilReachable(origin, web)]);

  playwright(['open', origin, '--browser', 'chrome']);
  try {
    playwright(['resize', '1280', '720']);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-capture-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-start-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-capture-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-enter-intro-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-capture-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-e2e-playwright.js'),
    ]);
    playwright([
      'run-code',
      '--filename',
      join(root, 'tools', 'run-six-act-browser-capture-playwright.js'),
    ]);
    process.stdout.write('Six-act browser E2E passed.\n');
  } catch (error) {
    try {
      playwright(['screenshot']);
    } catch {
      // Keep the flow assertion as the primary failure.
    }
    throw error;
  } finally {
    try {
      playwright(['close'], 30_000);
    } catch {
      // Preserve the original assertion failure when browser shutdown also fails.
    }
  }
}

try {
  await main();
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode === null) child.kill();
  }
}
