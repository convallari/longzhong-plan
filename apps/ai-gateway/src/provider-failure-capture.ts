import type { RequestId } from '@longzhong/contracts';

import type { GatewayRoute } from './types';

export type AiProviderFailureGeneration = 'initial' | 'contract_repair';
export type AiProviderFailurePayloadKind = 'message_content' | 'http_body';

export interface AiProviderFailureCaptureContext {
  readonly requestId: RequestId;
  readonly route: Exclude<GatewayRoute, 'unknown'>;
  readonly generation: AiProviderFailureGeneration;
}

export interface AiProviderFailureCaptureEvent extends AiProviderFailureCaptureContext {
  readonly structuralAttempt: 1 | 2;
  readonly stage: 'json_decode' | 'contract_validation';
  readonly issue: string;
  readonly payloadKind: AiProviderFailurePayloadKind;
  readonly rawResponse: string;
}

/** Local-development-only sink. Raw responses can contain model-echoed player text. */
export interface AiProviderFailureCaptureSink {
  write(event: AiProviderFailureCaptureEvent): void;
}

export function providerFailureCaptureContext(
  requestId: RequestId,
  route: Exclude<GatewayRoute, 'unknown'>,
  generation: AiProviderFailureGeneration,
): AiProviderFailureCaptureContext {
  return { requestId, route, generation };
}

export function writeProviderFailureCapture(
  sink: AiProviderFailureCaptureSink | undefined,
  event: AiProviderFailureCaptureEvent,
): void {
  try {
    sink?.write(event);
  } catch {
    // Failure diagnostics must never replace the original provider outcome.
  }
}
