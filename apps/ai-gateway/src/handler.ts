import {
  assertAiSceneArbitrationMatchesRequest,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseCampaignEvidenceAssessmentRequest,
  parseCampaignEvidenceAssessmentResponse,
  parseAiSceneArbitrationRequest,
  parseAiSceneArbitrationResponse,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
  parseNarrativeSummaryRequest,
  parseNarrativeSummaryResponse,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
  type CampaignEvidenceAssessmentRequest,
  type NarrativeSummaryRequest,
  type RequestId,
} from '@longzhong/contracts';

import { readJsonBody } from './body';
import { parseGatewayConfig, type GatewayConfig } from './config';
import { allowedRequestOrigin, preflightResponse } from './cors';
import { asGatewayError, GatewayError } from './errors';
import { IdempotencyCache, requestFingerprint } from './idempotency-cache';
import { callProvider } from './provider-call';
import { contractDiagnostic } from './provider-diagnostic';
import { failureResponse, jsonResult, successResponse } from './responses';
import type {
  AiGatewayHandler,
  AiGatewayOptions,
  GatewayHttpResult,
  GatewayLogEvent,
  GatewayRoute,
} from './types';

function routeFor(request: Request): GatewayRoute {
  const path = new URL(request.url).pathname;
  if (path === '/v1/ai/world-evolution') return 'world';
  if (path === '/v1/ai/scene-arbitration') return 'arbitration';
  if (path === '/v1/ai/narrative-summary') return 'summary';
  if (path === '/v1/ai/campaign-action-evidence') return 'campaign_evidence';
  return 'unknown';
}

async function arbitrationResult(
  config: GatewayConfig,
  request: AiSceneArbitrationRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const provider = await callProvider(
    (providerSignal) => config.provider.arbitrateScene(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    return jsonResult(
      assertAiSceneArbitrationMatchesRequest(
        request,
        parseAiSceneArbitrationResponse(provider.value),
      ),
      provider.attempts,
    );
  } catch (error) {
    throw new GatewayError(
      502,
      'invalid_provider_response',
      contractDiagnostic('gateway_validation', error),
    );
  }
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

async function worldResult(
  config: GatewayConfig,
  request: AiWorldEvolutionRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const provider = await callProvider(
    (providerSignal) => config.provider.evolveWorld(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    return jsonResult(
      assertAiWorldEvolutionResponseMatchesRequest(
        request,
        parseAiWorldEvolutionResponse(provider.value),
      ),
      provider.attempts,
    );
  } catch (error) {
    throw new GatewayError(
      502,
      'invalid_provider_response',
      contractDiagnostic('gateway_validation', error),
    );
  }
}

async function summaryResult(
  config: GatewayConfig,
  request: NarrativeSummaryRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const provider = await callProvider(
    (providerSignal) => config.provider.summarize(request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    return jsonResult(parseNarrativeSummaryResponse(request, provider.value), provider.attempts);
  } catch (error) {
    throw new GatewayError(
      502,
      'invalid_provider_response',
      contractDiagnostic('gateway_validation', error),
    );
  }
}

async function campaignEvidenceResult(
  config: GatewayConfig,
  request: CampaignEvidenceAssessmentRequest,
  signal: AbortSignal,
): Promise<GatewayHttpResult> {
  const assess = config.provider.assessCampaignActionEvidence;
  if (assess === undefined) throw new GatewayError(502, 'provider_unavailable');
  const provider = await callProvider(
    (providerSignal) => assess.call(config.provider, request, providerSignal),
    signal,
    config.timeoutMs,
    config.maxProviderAttempts,
  );
  try {
    return jsonResult(
      parseCampaignEvidenceAssessmentResponse(request, provider.value),
      provider.attempts,
    );
  } catch (error) {
    throw new GatewayError(
      502,
      'invalid_provider_response',
      contractDiagnostic('gateway_validation', error),
    );
  }
}

function completedLog(
  route: Exclude<GatewayRoute, 'unknown'>,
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
  const withDiagnostic =
    error.diagnostic === undefined ? base : { ...base, diagnostic: error.diagnostic };
  return requestId === undefined ? withDiagnostic : { ...withDiagnostic, requestId };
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
        route === 'arbitration'
          ? parseAiSceneArbitrationRequest(body)
          : route === 'summary'
            ? parseNarrativeSummaryRequest(body)
            : route === 'campaign_evidence'
              ? parseCampaignEvidenceAssessmentRequest(body)
              : parseAiWorldEvolutionRequest(body);
      requestId = parsed.requestId;
      const execution = await cache.execute(requestId, requestFingerprint(route, parsed), () =>
        route === 'arbitration'
          ? arbitrationResult(config, parsed as AiSceneArbitrationRequest, request.signal)
          : route === 'summary'
            ? summaryResult(config, parsed as NarrativeSummaryRequest, request.signal)
            : route === 'campaign_evidence'
              ? campaignEvidenceResult(
                  config,
                  parsed as CampaignEvidenceAssessmentRequest,
                  request.signal,
                )
              : worldResult(config, parsed as AiWorldEvolutionRequest, request.signal),
      );
      safeLog(
        config,
        completedLog(
          route as Exclude<GatewayRoute, 'unknown'>,
          requestId,
          execution.result,
          execution.cache,
        ),
      );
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
