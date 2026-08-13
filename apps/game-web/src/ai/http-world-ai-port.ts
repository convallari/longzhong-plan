import {
  assertAiSceneArbitrationMatchesRequest,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiSceneArbitrationResponse,
  parseAiWorldEvolutionResponse,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '@longzhong/contracts';

const MAX_JSON_BYTES = 64 * 1024;

export class AiGatewayRequestError extends Error {
  override readonly name = 'AiGatewayRequestError';

  constructor(
    readonly status: number,
    readonly code: string | null,
  ) {
    super(`AI gateway request failed with status ${status}${code === null ? '' : ` (${code})`}`);
  }
}

function errorCode(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const error = (value as Record<string, unknown>).error;
  if (typeof error !== 'object' || error === null || Array.isArray(error)) return null;
  const code = (error as Record<string, unknown>).code;
  return typeof code === 'string' && code.length <= 80 ? code : null;
}

async function checkedJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
    throw new RangeError('AI gateway JSON response is too large');
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (!response.ok) throw new AiGatewayRequestError(response.status, null);
    throw error;
  }
  if (!response.ok) throw new AiGatewayRequestError(response.status, errorCode(value));
  return value;
}

export class HttpWorldAiPort implements WorldAiPort {
  constructor(
    private readonly gatewayUrl: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async arbitrateScene(
    request: AiSceneArbitrationRequest,
    signal?: AbortSignal,
  ): Promise<AiSceneArbitrationResponse> {
    const response = await this.fetcher(`${this.gatewayUrl}/v1/ai/scene-arbitration`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(request),
      credentials: 'omit',
      ...(signal === undefined ? {} : { signal }),
    });
    return assertAiSceneArbitrationMatchesRequest(
      request,
      parseAiSceneArbitrationResponse(await checkedJson(response)),
    );
  }

  async evolveWorld(
    request: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse> {
    const response = await this.fetcher(`${this.gatewayUrl}/v1/ai/world-evolution`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(request),
      credentials: 'omit',
      ...(signal === undefined ? {} : { signal }),
    });
    return assertAiWorldEvolutionResponseMatchesRequest(
      request,
      parseAiWorldEvolutionResponse(await checkedJson(response)),
    );
  }
}
