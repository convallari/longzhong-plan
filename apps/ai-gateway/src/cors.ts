import { GatewayError } from './errors';

export function allowedRequestOrigin(
  request: Request,
  allowedOrigins: ReadonlySet<string>,
): string | null {
  const origin = request.headers.get('origin');
  if (origin === null) return null;
  if (!allowedOrigins.has(origin)) throw new GatewayError(403, 'forbidden_origin');
  return origin;
}

export function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({ vary: 'Origin' });
  if (origin !== null) headers.set('access-control-allow-origin', origin);
  return headers;
}

export function preflightResponse(request: Request, origin: string | null): Response {
  if (origin === null || request.headers.get('access-control-request-method') !== 'POST') {
    throw new GatewayError(400, 'invalid_preflight');
  }
  const requestedHeaders = (request.headers.get('access-control-request-headers') ?? '')
    .split(',')
    .map((header) => header.trim().toLowerCase())
    .filter(Boolean);
  if (requestedHeaders.some((header) => header !== 'content-type')) {
    throw new GatewayError(400, 'invalid_preflight');
  }
  const headers = corsHeaders(origin);
  headers.set('access-control-allow-methods', 'POST');
  headers.set('access-control-allow-headers', 'Content-Type');
  headers.set('access-control-max-age', '600');
  return new Response(null, { status: 204, headers });
}
