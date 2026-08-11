import { corsHeaders } from './cors';
import { errorBody, type GatewayError } from './errors';
import type { GatewayHttpResult } from './types';

export function jsonResult(value: unknown, providerAttempts: number): GatewayHttpResult {
  return {
    status: 200,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify(value),
    providerAttempts,
  };
}

function commonHeaders(origin: string | null): Headers {
  const headers = corsHeaders(origin);
  headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  return headers;
}

export function successResponse(result: GatewayHttpResult, origin: string | null): Response {
  const headers = commonHeaders(origin);
  headers.set('content-type', result.contentType);
  return new Response(result.body, { status: result.status, headers });
}

export function failureResponse(error: GatewayError, origin: string | null): Response {
  const headers = commonHeaders(origin);
  headers.set('content-type', 'application/json; charset=utf-8');
  if (error.status === 405) headers.set('allow', 'POST, OPTIONS');
  return new Response(errorBody(error), { status: error.status, headers });
}
