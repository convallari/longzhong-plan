import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { GatewayLogEvent, GatewayLogSink } from '../apps/ai-gateway/src/types';
import type {
  AiProviderFailureCaptureEvent,
  AiProviderFailureCaptureSink,
} from '../apps/ai-gateway/src/provider-failure-capture';

export const DEFAULT_LOCAL_GATEWAY_LOG_PATH = fileURLToPath(
  new URL('../.runtime/logs/ai-gateway.ndjson', import.meta.url),
);
export const DEFAULT_LOCAL_AI_FAILURE_LOG_PATH = fileURLToPath(
  new URL('../.runtime/logs/ai-gateway-failures.ndjson', import.meta.url),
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

interface LocalAiFailureLogOptions {
  readonly logPath?: string;
  readonly nowIso?: () => string;
}

export function createLocalAiFailureLogSink(
  options: LocalAiFailureLogOptions = {},
): AiProviderFailureCaptureSink {
  const logPath = options.logPath ?? DEFAULT_LOCAL_AI_FAILURE_LOG_PATH;
  const nowIso = options.nowIso ?? (() => new Date().toISOString());
  mkdirSync(path.dirname(logPath), { recursive: true });
  return {
    write(event: AiProviderFailureCaptureEvent): void {
      try {
        appendFileSync(logPath, `${JSON.stringify({ loggedAt: nowIso(), ...event })}\n`, 'utf8');
      } catch {
        // The original provider failure remains authoritative if local capture fails.
      }
    },
  };
}
