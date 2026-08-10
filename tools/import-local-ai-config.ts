import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  DEFAULT_LOCAL_AI_CONFIG_PATH,
  parseLocalAiConfig,
  resolveLocalAiConfigPath,
} from './local-ai-config';

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? undefined : process.argv[index + 1];
}

async function main(): Promise<void> {
  const sourcePath = argument('from');
  if (sourcePath === undefined) {
    throw new TypeError('Usage: npm run ai:config:import -- --from <json> [--to <json>]');
  }
  const destinationPath = resolveLocalAiConfigPath(argument('to'));
  const config = parseLocalAiConfig(JSON.parse(await readFile(path.resolve(sourcePath), 'utf8')));
  await mkdir(path.dirname(destinationPath), { recursive: true });
  await writeFile(destinationPath, `${JSON.stringify(config, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  await chmod(destinationPath, 0o600).catch(() => undefined);
  process.stdout.write(
    `Local ${config.provider} config imported to ${destinationPath === DEFAULT_LOCAL_AI_CONFIG_PATH ? '.local/ai-provider.json' : destinationPath}\n`,
  );
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Config import failed'}\n`);
  process.exitCode = 1;
});
