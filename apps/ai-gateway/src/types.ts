import type {
  AiSceneArbitrationRequest,
  AiWorldEvolutionRequest,
  CampaignEvidenceAssessmentRequest,
  NarrativeSummaryRequest,
  Clock,
  RequestId,
} from '@longzhong/contracts';

export type GatewayRoute = 'world' | 'arbitration' | 'summary' | 'campaign_evidence' | 'unknown';

export interface AiGatewayProvider {
  arbitrateScene(request: AiSceneArbitrationRequest, signal: AbortSignal): Promise<unknown>;
  evolveWorld(request: AiWorldEvolutionRequest, signal: AbortSignal): Promise<unknown>;
  summarize(request: NarrativeSummaryRequest, signal: AbortSignal): Promise<unknown>;
  /** Optional only for backwards-compatible injected providers; live providers implement it. */
  assessCampaignActionEvidence?(
    request: CampaignEvidenceAssessmentRequest,
    signal: AbortSignal,
  ): Promise<unknown>;
}

export interface GatewayLogEvent {
  readonly level: 'info' | 'warn';
  readonly event: 'request_completed' | 'request_rejected';
  readonly route: GatewayRoute;
  readonly status: number;
  readonly code: string;
  readonly requestId?: RequestId;
  readonly providerAttempts?: number;
  readonly cache: 'hit' | 'miss' | 'none';
}

export interface GatewayLogSink {
  write(event: GatewayLogEvent): void;
}

export interface AiGatewayOptions {
  readonly provider: AiGatewayProvider;
  readonly clock: Clock;
  readonly allowedOrigins: readonly string[];
  readonly maxBodyBytes?: number;
  readonly timeoutMs?: number;
  readonly maxProviderAttempts?: number;
  readonly idempotencyTtlMs?: number;
  readonly maxIdempotencyEntries?: number;
  readonly logSink?: GatewayLogSink;
}

export type AiGatewayHandler = (request: Request) => Promise<Response>;

export interface GatewayHttpResult {
  readonly status: number;
  readonly contentType: 'application/json; charset=utf-8';
  readonly body: string;
  readonly providerAttempts: number;
}
