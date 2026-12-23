import type { GatewayProviderDiagnostic } from './types';

export type GatewayErrorCode =
  | 'forbidden_origin'
  | 'idempotency_capacity'
  | 'idempotency_conflict'
  | 'invalid_preflight'
  | 'invalid_provider_response'
  | 'invalid_request'
  | 'method_not_allowed'
  | 'not_found'
  | 'payload_too_large'
  | 'provider_timeout'
  | 'provider_quota_exhausted'
  | 'provider_access_denied'
  | 'provider_rate_limited'
  | 'provider_unavailable'
  | 'request_aborted'
  | 'request_timeout'
  | 'unsupported_media_type';

const PUBLIC_MESSAGES: Readonly<Record<GatewayErrorCode, string>> = {
  forbidden_origin: 'The request origin is not allowed.',
  idempotency_capacity: 'The request cannot be accepted right now.',
  idempotency_conflict: 'The request ID was already used for different input.',
  invalid_preflight: 'The preflight request is invalid.',
  invalid_provider_response: 'The AI provider returned an invalid response.',
  invalid_request: 'The request is invalid.',
  method_not_allowed: 'The HTTP method is not allowed.',
  not_found: 'The endpoint was not found.',
  payload_too_large: 'The request body is too large.',
  provider_timeout: 'The AI provider did not respond in time.',
  provider_quota_exhausted: 'The AI provider quota is exhausted.',
  provider_access_denied: 'The AI provider connection is not authorized.',
  provider_rate_limited: 'The AI provider is temporarily rate limited.',
  provider_unavailable: 'The AI provider is unavailable.',
  request_aborted: 'The request was cancelled.',
  request_timeout: 'The request body was not received in time.',
  unsupported_media_type: 'The request must contain JSON.',
};

export class GatewayError extends Error {
  constructor(
    readonly status: number,
    readonly code: GatewayErrorCode,
    readonly diagnostic?: GatewayProviderDiagnostic,
  ) {
    super(PUBLIC_MESSAGES[code]);
    this.name = 'GatewayError';
  }
}

export function asGatewayError(value: unknown): GatewayError {
  return value instanceof GatewayError ? value : new GatewayError(500, 'provider_unavailable');
}

export function errorBody(error: GatewayError): string {
  return JSON.stringify({
    error: {
      code: error.code,
      message: error.message,
      ...(error.diagnostic === undefined ? {} : { diagnostic: error.diagnostic }),
    },
  });
}
