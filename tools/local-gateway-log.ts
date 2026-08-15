import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { GatewayLogEvent, GatewayLogSink } from '../apps/ai-gateway/src/types';

export const DEFAULT_LOCAL_GATEWAY_LOG_PATH = fileURLToPath(
  new URL('../.runtime/logs/ai-gateway.ndjson', import.meta.url),
);

interface LocalGatewayLogOptions {
  readonly logPath?: string;
  readonly nowIso?: () => string;
  readonly terminalWrite?: (line: string) => void;
}

export function createLocalGatewayLogSink(options: LocalGatewayLogOptions = {}): GatewayLogSink {
  const logPath = options.logPath ?? DEFAULT_LOCAL_GATEWAY_LOG_PATH;
  const nowIso = options.nowIso ?? (() => new Date().toISOString());
  const terminalWrite = options.terminalWrite ?? ((line: string) => process.stdout.write(line));
  mkdirSync(path.dirname(logPath), { recursive: true });
  return {
    write(event: GatewayLogEvent): void {
      terminalWrite(`${JSON.stringify(event)}\n`);
      try {
        appendFileSync(logPath, `${JSON.stringify({ loggedAt: nowIso(), ...event })}\n`, 'utf8');
      } catch {
        terminalWrite(`${JSON.stringify({ level: 'warn', event: 'gateway_log_write_failed' })}\n`);
      }
    },
  };
}
