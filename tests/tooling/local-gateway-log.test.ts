import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { stableId } from '../../packages/contracts/src/index';
import {
  createLocalAiFailureLogSink,
  createLocalGatewayLogSink,
} from '../../tools/local-gateway-log';

describe('local AI gateway log', () => {
  it('appends timestamped NDJSON without changing the terminal event', () => {
    const directory = mkdtempSync(join(tmpdir(), 'longzhong-gateway-log-'));
    const logPath = join(directory, 'ai-gateway.ndjson');
    const terminal: string[] = [];
    try {
      const sink = createLocalGatewayLogSink({
        logPath,
        nowIso: () => '2026-08-16T00:00:00.000Z',
        terminalWrite: (line) => terminal.push(line),
      });
      const event = {
        level: 'warn' as const,
        event: 'request_rejected' as const,
        route: 'world' as const,
        status: 502,
        code: 'provider_unavailable',
        requestId: stableId.request('request.gateway.log.1'),
        cache: 'none' as const,
        diagnostic: {
          stage: 'provider_http' as const,
          repairAttempted: false,
          initialIssue: 'Upstream HTTP status 400',
        },
      };

      sink.write(event);

      expect(JSON.parse(readFileSync(logPath, 'utf8').trim())).toEqual({
        loggedAt: '2026-08-16T00:00:00.000Z',
        ...event,
      });
      expect(terminal).toEqual([`${JSON.stringify(event)}\n`]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('writes an exact failed model reply only to the local failure log', () => {
    const directory = mkdtempSync(join(tmpdir(), 'longzhong-ai-failure-log-'));
    const logPath = join(directory, 'ai-gateway-failures.ndjson');
    const rawResponse = '{\n  "screenplay": ["未通过的原始回复"]\n}';
    try {
      const sink = createLocalAiFailureLogSink({
        logPath,
        nowIso: () => '2026-08-17T00:00:00.000Z',
      });

      sink.write({
        requestId: stableId.request('request.gateway.failure-log.1'),
        route: 'world',
        generation: 'contract_repair',
        structuralAttempt: 1,
        stage: 'contract_validation',
        issue: 'AI world response is invalid',
        payloadKind: 'message_content',
        rawResponse,
      });

      expect(JSON.parse(readFileSync(logPath, 'utf8').trim())).toEqual({
        loggedAt: '2026-08-17T00:00:00.000Z',
        requestId: 'request.gateway.failure-log.1',
        route: 'world',
        generation: 'contract_repair',
        structuralAttempt: 1,
        stage: 'contract_validation',
        issue: 'AI world response is invalid',
        payloadKind: 'message_content',
        rawResponse,
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
