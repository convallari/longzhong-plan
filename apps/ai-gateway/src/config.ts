import type { AiGatewayOptions } from './types';

export interface GatewayConfig {
  readonly provider: AiGatewayOptions['provider'];
  readonly allowedOrigins: ReadonlySet<string>;
  readonly maxBodyBytes: number;
  readonly timeoutMs: number;
  readonly maxProviderAttempts: number;
  readonly dialogueChunkCharacters: number;
  readonly idempotencyTtlMs: number;
  readonly maxIdempotencyEntries: number;
  readonly nowMs: () => number;
  readonly logSink: AiGatewayOptions['logSink'];
}

function boundedInteger(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
  label: string,
): number {
  const selected = value ?? fallback;
  if (!Number.isInteger(selected) || selected < min || selected > max) {
    throw new RangeError(`${label} must be an integer between ${min} and ${max}`);
  }
  return selected;
}

function parseAllowedOrigins(values: readonly string[]): ReadonlySet<string> {
  if (values.length < 1 || values.length > 16 || new Set(values).size !== values.length) {
    throw new TypeError('allowedOrigins must contain 1-16 unique origins');
  }
  for (const value of values) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new TypeError('allowedOrigins must contain absolute HTTP(S) origins');
    }
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.origin !== value ||
      url.username !== '' ||
      url.password !== ''
    ) {
      throw new TypeError('allowedOrigins must contain exact HTTP(S) origins');
    }
  }
  return new Set(values);
}

export function parseGatewayConfig(options: AiGatewayOptions): GatewayConfig {
  return {
    provider: options.provider,
    allowedOrigins: parseAllowedOrigins(options.allowedOrigins),
    maxBodyBytes: boundedInteger(options.maxBodyBytes, 32_768, 64, 1_048_576, 'maxBodyBytes'),
    timeoutMs: boundedInteger(options.timeoutMs, 10_000, 1, 60_000, 'timeoutMs'),
    maxProviderAttempts: boundedInteger(
      options.maxProviderAttempts,
      1,
      1,
      3,
      'maxProviderAttempts',
    ),
    dialogueChunkCharacters: boundedInteger(
      options.dialogueChunkCharacters,
      80,
      1,
      160,
      'dialogueChunkCharacters',
    ),
    idempotencyTtlMs: boundedInteger(
      options.idempotencyTtlMs,
      300_000,
      1_000,
      3_600_000,
      'idempotencyTtlMs',
    ),
    maxIdempotencyEntries: boundedInteger(
      options.maxIdempotencyEntries,
      512,
      1,
      10_000,
      'maxIdempotencyEntries',
    ),
    nowMs: () => options.clock.nowMs(),
    logSink: options.logSink,
  };
}
