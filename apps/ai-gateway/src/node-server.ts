import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

import type { AiGatewayHandler } from './types';

function requestUrl(request: IncomingMessage): URL {
  const host = request.headers.host;
  if (host === undefined) throw new TypeError('Gateway request is missing a Host header');
  return new URL(request.url ?? '/', `http://${host}`);
}

function webRequest(request: IncomingMessage, signal: AbortSignal): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
    else headers.set(name, value);
  }
  const method = request.method ?? 'GET';
  const carriesBody = method !== 'GET' && method !== 'HEAD';
  const init: RequestInit & { duplex?: 'half' } = {
    method,
    headers,
    signal,
    ...(carriesBody
      ? { body: Readable.toWeb(request) as ReadableStream<Uint8Array>, duplex: 'half' }
      : {}),
  };
  return new Request(requestUrl(request), init);
}

async function writeResponse(response: Response, target: ServerResponse): Promise<void> {
  target.statusCode = response.status;
  response.headers.forEach((value, name) => target.setHeader(name, value));
  target.end(Buffer.from(await response.arrayBuffer()));
}

export function createAiGatewayHttpServer(handler: AiGatewayHandler): Server {
  return createServer((request, response) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    request.once('aborted', abort);
    response.once('close', () => {
      if (!response.writableEnded) abort();
    });
    Promise.resolve()
      .then(() => handler(webRequest(request, controller.signal)))
      .then((result) => writeResponse(result, response))
      .catch(() => {
        if (response.headersSent) {
          response.destroy();
          return;
        }
        response.statusCode = 500;
        response.setHeader('content-type', 'application/json; charset=utf-8');
        response.end('{"error":{"code":"gateway_internal_error"}}');
      });
  });
}
