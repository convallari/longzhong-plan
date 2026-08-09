import type { AiDialogueResponse, AiDialogueStreamEvent } from '@longzhong/contracts';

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

export function dialogueResult(
  response: AiDialogueResponse,
  chunkCharacters: number,
  providerAttempts: number,
): GatewayHttpResult {
  const events: AiDialogueStreamEvent[] = [
    { contractVersion: 2, type: 'start', requestId: response.requestId },
  ];
  for (let offset = 0; offset < response.line.text.length; offset += chunkCharacters) {
    events.push({
      contractVersion: 2,
      type: 'text_delta',
      requestId: response.requestId,
      text: response.line.text.slice(offset, offset + chunkCharacters),
    });
  }
  events.push({
    contractVersion: 2,
    type: 'complete',
    requestId: response.requestId,
    response,
  });
  return {
    status: 200,
    contentType: 'application/x-ndjson; charset=utf-8',
    body: `${events.map((event) => JSON.stringify(event)).join('\n')}\n`,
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
