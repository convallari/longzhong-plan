import type { RequestId } from '@longzhong/contracts';

import { GatewayError } from './errors';
import type { GatewayHttpResult } from './types';

interface PendingEntry {
  readonly kind: 'pending';
  readonly fingerprint: string;
  readonly promise: Promise<GatewayHttpResult>;
}

interface CompleteEntry {
  readonly kind: 'complete';
  readonly fingerprint: string;
  readonly result: GatewayHttpResult;
  readonly expiresAtMs: number;
}

type CacheEntry = CompleteEntry | PendingEntry;

export interface CacheExecution {
  readonly result: GatewayHttpResult;
  readonly cache: 'hit' | 'miss';
}

export class IdempotencyCache {
  private readonly entries = new Map<RequestId, CacheEntry>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly nowMs: () => number,
  ) {}

  async execute(
    requestId: RequestId,
    fingerprint: string,
    operation: () => Promise<GatewayHttpResult>,
  ): Promise<CacheExecution> {
    this.removeExpired();
    const existing = this.entries.get(requestId);
    if (existing !== undefined) {
      if (existing.fingerprint !== fingerprint) {
        throw new GatewayError(409, 'idempotency_conflict');
      }
      return {
        result: existing.kind === 'complete' ? existing.result : await existing.promise,
        cache: 'hit',
      };
    }
    this.makeRoom();
    const promise = operation();
    this.entries.set(requestId, { kind: 'pending', fingerprint, promise });
    try {
      const result = await promise;
      this.entries.set(requestId, {
        kind: 'complete',
        fingerprint,
        result,
        expiresAtMs: this.nowMs() + this.ttlMs,
      });
      return { result, cache: 'miss' };
    } catch (error) {
      this.entries.delete(requestId);
      throw error;
    }
  }

  private removeExpired(): void {
    const now = this.nowMs();
    for (const [requestId, entry] of this.entries) {
      if (entry.kind === 'complete' && entry.expiresAtMs <= now) {
        this.entries.delete(requestId);
      }
    }
  }

  private makeRoom(): void {
    if (this.entries.size < this.maxEntries) return;
    const completed = [...this.entries].find(([, entry]) => entry.kind === 'complete');
    if (completed === undefined) throw new GatewayError(503, 'idempotency_capacity');
    this.entries.delete(completed[0]);
  }
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const object = value as Record<string, unknown>;
  return `{${Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonical(object[key])}`)
    .join(',')}}`;
}

export function requestFingerprint(route: string, request: unknown): string {
  return `${route}:${canonical(request)}`;
}
