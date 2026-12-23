import { createDeepSeekProvider } from './deepseek-provider';
import { createAiGatewayHandler } from './handler';
import type { AiGatewayHandler, GatewayLogEvent } from './types';

interface SiteAssetBinding {
  fetch(request: Request): Promise<Response>;
}

export interface SiteWorkerEnvironment {
  readonly ASSETS: SiteAssetBinding;
  readonly DASHSCOPE_API_KEY?: string;
  readonly DASHSCOPE_MODEL?: string;
}

interface SiteWorker {
  fetch(request: Request, environment: SiteWorkerEnvironment): Promise<Response>;
}

type SiteGatewayFactory = (environment: SiteWorkerEnvironment, origin: string) => AiGatewayHandler;

function productionGatewayLogSink(event: GatewayLogEvent): void {
  console.log(JSON.stringify(event));
}

function requiredEnvironmentText(value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new TypeError('Sites AI gateway environment is incomplete');
  }
  return value.trim();
}

function productionGateway(environment: SiteWorkerEnvironment, origin: string): AiGatewayHandler {
  return createAiGatewayHandler({
    provider: createDeepSeekProvider({
      apiKey: requiredEnvironmentText(environment.DASHSCOPE_API_KEY),
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: requiredEnvironmentText(environment.DASHSCOPE_MODEL),
      provider: 'bailian-compatible',
    }),
    clock: { nowMs: () => Date.now() },
    allowedOrigins: [origin],
    logSink: { write: productionGatewayLogSink },
    timeoutMs: 20_000,
  });
}

function unavailableGatewayResponse(): Response {
  return new Response(JSON.stringify({ error: { code: 'gateway_not_configured' } }), {
    status: 503,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function isGatewayRequest(request: Request): boolean {
  return new URL(request.url).pathname.startsWith('/v1/ai/');
}

export function createSiteWorker(
  gatewayFactory: SiteGatewayFactory = productionGateway,
): SiteWorker {
  const gatewaysByOrigin = new Map<string, AiGatewayHandler>();
  return {
    async fetch(request, environment) {
      if (!isGatewayRequest(request)) return environment.ASSETS.fetch(request);
      const origin = new URL(request.url).origin;
      try {
        let gateway = gatewaysByOrigin.get(origin);
        if (gateway === undefined) {
          gateway = gatewayFactory(environment, origin);
          gatewaysByOrigin.set(origin, gateway);
        }
        return await gateway(request);
      } catch {
        return unavailableGatewayResponse();
      }
    },
  };
}

export default createSiteWorker();
