import type {
  AiDialogueRequest,
  AiInteractionCandidateRequest,
  AiWorldEvolutionRequest,
  Clock,
  RequestId,
} from '@longzhong/contracts';

export type GatewayRoute = 'dialogue' | 'interaction' | 'world' | 'unknown';

export interface AiGatewayProvider {
  classifyInteraction(
    request: AiInteractionCandidateRequest,
    signal: AbortSignal,
  ): Promise<unknown>;
  generateDialogue(request: AiDialogueRequest, signal: AbortSignal): Promise<unknown>;
  evolveWorld?(request: AiWorldEvolutionRequest, signal: AbortSignal): Promise<unknown>;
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
  readonly dialogueChunkCharacters?: number;
  readonly idempotencyTtlMs?: number;
  readonly maxIdempotencyEntries?: number;
  readonly logSink?: GatewayLogSink;
}

export type AiGatewayHandler = (request: Request) => Promise<Response>;

export interface GatewayHttpResult {
  readonly status: number;
  readonly contentType: 'application/json; charset=utf-8' | 'application/x-ndjson; charset=utf-8';
  readonly body: string;
  readonly providerAttempts: number;
}
