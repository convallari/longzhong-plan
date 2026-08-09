import { GatewayError } from './errors';

export interface ProviderCallResult {
  readonly value: unknown;
  readonly attempts: number;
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
      } catch {
        if (controller.signal.aborted) {
          throw new GatewayError(
            timeoutReached ? 504 : 499,
            timeoutReached ? 'provider_timeout' : 'request_aborted',
          );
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
