import {
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '@longzhong/contracts';

const MAX_JSON_BYTES = 64 * 1024;

async function checkedJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error(`AI gateway request failed with status ${response.status}`);
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
    throw new RangeError('AI gateway JSON response is too large');
  }
  return JSON.parse(text);
}

export class HttpWorldAiPort implements WorldAiPort {
  constructor(
    private readonly gatewayUrl: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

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
