import { GatewayError } from './errors';
import { ProviderFailure } from './provider-failure';

export interface ProviderCallResult {
  readonly value: unknown;
  readonly attempts: number;
}

function gatewayErrorForProviderFailure(failure: ProviderFailure): GatewayError {
  switch (failure.kind) {
    case 'quota_exhausted':
      return new GatewayError(502, 'provider_quota_exhausted', failure.diagnostic);
    case 'access_denied':
      return new GatewayError(502, 'provider_access_denied', failure.diagnostic);
    case 'rate_limited':
      return new GatewayError(503, 'provider_rate_limited', failure.diagnostic);
    case 'invalid_response':
      return new GatewayError(502, 'invalid_provider_response', failure.diagnostic);
    case 'unavailable':
      return new GatewayError(502, 'provider_unavailable', failure.diagnostic);
  }
}

function canRetry(failure: ProviderFailure): boolean {
  return failure.kind === 'rate_limited' || failure.kind === 'unavailable';
}

function runAbortable(operation: () => Promise<unknown>, signal: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const rejectForAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal.aborted) {
      rejectForAbort();
      return;
    }
    signal.addEventListener('abort', rejectForAbort, { once: true });
    Promise.resolve()
      .then(operation)
      .then(
        (value) => {
          signal.removeEventListener('abort', rejectForAbort);
          resolve(value);
        },
        (error: unknown) => {
          signal.removeEventListener('abort', rejectForAbort);
          reject(error);
        },
      );
  });
}

export async function callProvider(
  operation: (signal: AbortSignal) => Promise<unknown>,
  requestSignal: AbortSignal,
  timeoutMs: number,
  maxAttempts: number,
): Promise<ProviderCallResult> {
  const controller = new AbortController();
  let timeoutReached = false;
  const abortForRequest = () => controller.abort();
  if (requestSignal.aborted) abortForRequest();
  else requestSignal.addEventListener('abort', abortForRequest, { once: true });
  const timeout = setTimeout(() => {
    timeoutReached = true;
    controller.abort();
  }, timeoutMs);

  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const value = await runAbortable(() => operation(controller.signal), controller.signal);
        return { value, attempts: attempt };
      } catch (error) {
        if (controller.signal.aborted) {
          throw new GatewayError(
            timeoutReached ? 504 : 499,
            timeoutReached ? 'provider_timeout' : 'request_aborted',
          );
        }
        if (error instanceof GatewayError) throw error;
        if (error instanceof ProviderFailure && (!canRetry(error) || attempt === maxAttempts)) {
          throw gatewayErrorForProviderFailure(error);
        }
        if (attempt === maxAttempts) throw new GatewayError(502, 'provider_unavailable');
      }
    }
    throw new GatewayError(502, 'provider_unavailable');
  } finally {
    clearTimeout(timeout);
    requestSignal.removeEventListener('abort', abortForRequest);
  }
}
