import {
  assertAiDialogueResponseMatchesRequest,
  assertAiInteractionCandidateAllowed,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiInteractionCandidateRequest,
  parseAiInteractionCandidateResponse,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
  type AiDialogueRequest,
  type AiInteractionCandidateRequest,
  type AiWorldEvolutionRequest,
  type RequestId,
} from '@longzhong/contracts';

import { readJsonBody } from './body';
import { parseGatewayConfig, type GatewayConfig } from './config';
import { allowedRequestOrigin, preflightResponse } from './cors';
import { asGatewayError, GatewayError } from './errors';
import { IdempotencyCache, requestFingerprint } from './idempotency-cache';
import { callProvider } from './provider-call';
import { dialogueResult, failureResponse, jsonResult, successResponse } from './responses';
import type {
  AiGatewayHandler,
  AiGatewayOptions,
  GatewayHttpResult,
  GatewayLogEvent,
  GatewayRoute,
} from './types';

function routeFor(request: Request): GatewayRoute {
  const path = new URL(request.url).pathname;
  if (path === '/v1/ai/interaction') return 'interaction';
  if (path === '/v1/ai/dialogue') return 'dialogue';
  if (path === '/v1/ai/world-evolution') return 'world';
  return 'unknown';
}

function validatePost(request: Request, route: GatewayRoute): void {
  if (route === 'unknown') throw new GatewayError(404, 'not_found');
  if (request.method !== 'POST') throw new GatewayError(405, 'method_not_allowed');
  const contentEncoding = request.headers.get('content-encoding');
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (
    contentType !== 'application/json' ||
    (contentEncoding !== null && contentEncoding.toLowerCase() !== 'identity')
  ) {
    throw new GatewayError(415, 'unsupported_media_type');
  }
}

function safeLog(config: GatewayConfig, event: GatewayLogEvent): void {
  try {
    config.logSink?.write(Object.freeze(event));
  } catch {
    // Logging must never change the request result.
  }
}

async function interactionResult(
  config: GatewayConfig,
  request: AiInteractionCandidateRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const provider = await callProvider(
    (providerSignal) => config.provider.classifyInteraction(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    const response = assertAiInteractionCandidateAllowed(
      request,
      parseAiInteractionCandidateResponse(provider.value),
    );
    return jsonResult(response, provider.attempts);
  } catch {
    throw new GatewayError(502, 'invalid_provider_response');
  }
}

async function dialogueHttpResult(
  config: GatewayConfig,
  request: AiDialogueRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const provider = await callProvider(
    (providerSignal) => config.provider.generateDialogue(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    const response = assertAiDialogueResponseMatchesRequest(
      request,
      parseAiDialogueResponse(provider.value),
    );
    return dialogueResult(response, config.dialogueChunkCharacters, provider.attempts);
  } catch {
    throw new GatewayError(502, 'invalid_provider_response');
  }
}

async function worldHttpResult(
  config: GatewayConfig,
  request: AiWorldEvolutionRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  if (config.provider.evolveWorld === undefined) {
    throw new GatewayError(503, 'provider_unavailable');
  }
  const provider = await callProvider(
    (providerSignal) => config.provider.evolveWorld!(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    const response = assertAiWorldEvolutionResponseMatchesRequest(
      request,
      parseAiWorldEvolutionResponse(provider.value),
    );
    return jsonResult(response, provider.attempts);
  } catch {
    throw new GatewayError(502, 'invalid_provider_response');
  }
}

function completedLog(
  route: GatewayRoute,
  requestId: RequestId,
  result: GatewayHttpResult,
  cache: 'hit' | 'miss',
): GatewayLogEvent {
  return {
    level: 'info',
    event: 'request_completed',
    route,
    status: result.status,
    code: 'ok',
    requestId,
    providerAttempts: result.providerAttempts,
    cache,
  };
}

function rejectedLog(
  route: GatewayRoute,
  error: GatewayError,
  requestId: RequestId | undefined,
): GatewayLogEvent {
  const base = {
    level: 'warn' as const,
    event: 'request_rejected' as const,
    route,
    status: error.status,
    code: error.code,
    cache: 'none' as const,
  };
  return requestId === undefined ? base : { ...base, requestId };
}

export function createAiGatewayHandler(options: AiGatewayOptions): AiGatewayHandler {
  const config = parseGatewayConfig(options);
  const cache = new IdempotencyCache(
    config.maxIdempotencyEntries,
    config.idempotencyTtlMs,
    config.nowMs,
  );
  return async (request) => {
    const route = routeFor(request);
    let origin: string | null = null;
    let requestId: RequestId | undefined;
    try {
      origin = allowedRequestOrigin(request, config.allowedOrigins);
      if (request.method === 'OPTIONS') {
        if (route === 'unknown') throw new GatewayError(404, 'not_found');
        return preflightResponse(request, origin);
      }
      validatePost(request, route);
      if (request.signal.aborted) throw new GatewayError(499, 'request_aborted');
      const body = await readJsonBody(request, config.maxBodyBytes, config.timeoutMs);
      const parsed =
        route === 'interaction'
          ? parseAiInteractionCandidateRequest(body)
          : route === 'dialogue'
            ? parseAiDialogueRequest(body)
            : parseAiWorldEvolutionRequest(body);
      requestId = parsed.requestId;
      const execution = await cache.execute(requestId, requestFingerprint(route, parsed), () =>
        route === 'interaction'
          ? interactionResult(config, parsed as AiInteractionCandidateRequest, request.signal)
          : route === 'dialogue'
            ? dialogueHttpResult(config, parsed as AiDialogueRequest, request.signal)
            : worldHttpResult(config, parsed as AiWorldEvolutionRequest, request.signal),
      );
      safeLog(config, completedLog(route, requestId, execution.result, execution.cache));
      return successResponse(execution.result, origin);
    } catch (error) {
      const gatewayError =
        error instanceof GatewayError
          ? error
          : error instanceof TypeError || error instanceof RangeError
            ? new GatewayError(400, 'invalid_request')
            : asGatewayError(error);
      safeLog(config, rejectedLog(route, gatewayError, requestId));
      return failureResponse(gatewayError, origin);
    }
  };
}
