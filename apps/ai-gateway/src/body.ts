import { GatewayError } from './errors';

function declaredLength(request: Request): number | null {
  const header = request.headers.get('content-length');
  if (header === null) return null;
  if (!/^\d+$/.test(header)) throw new GatewayError(400, 'invalid_request');
  const value = Number(header);
  if (!Number.isSafeInteger(value)) throw new GatewayError(413, 'payload_too_large');
  return value;
}

export async function readJsonBody(
  request: Request,
  maxBodyBytes: number,
  timeoutMs: number,
): Promise<unknown> {
  const length = declaredLength(request);
  if (length !== null && length > maxBodyBytes) {
    throw new GatewayError(413, 'payload_too_large');
  }
  if (request.body === null) throw new GatewayError(400, 'invalid_request');

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(() => reject(new GatewayError(408, 'request_timeout')), timeoutMs);
  });
  let rejectForAbort: (() => void) | undefined;
  const cancellation = new Promise<never>((_resolve, reject) => {
    rejectForAbort = () => reject(new GatewayError(499, 'request_aborted'));
    if (request.signal.aborted) rejectForAbort();
    else request.signal.addEventListener('abort', rejectForAbort, { once: true });
  });
  try {
    while (true) {
      const chunk = await Promise.race([reader.read(), deadline, cancellation]);
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBodyBytes) {
        void reader.cancel().catch(() => undefined);
        throw new GatewayError(413, 'payload_too_large');
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
  } catch (error) {
    if (error instanceof GatewayError) {
      void reader.cancel().catch(() => undefined);
      throw error;
    }
    if (request.signal.aborted) throw new GatewayError(499, 'request_aborted');
    throw new GatewayError(400, 'invalid_request');
  } finally {
    clearTimeout(timeout);
    if (rejectForAbort !== undefined) {
      request.signal.removeEventListener('abort', rejectForAbort);
    }
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GatewayError(400, 'invalid_request');
  }
}
