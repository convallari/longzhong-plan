import {
  parseNarrativeSummaryResponse,
  type NarrativeSummaryPort,
  type NarrativeSummaryRequest,
  type NarrativeSummaryResponse,
} from '@longzhong/contracts';

import { AiGatewayRequestError } from './http-world-ai-port';

const MAX_JSON_BYTES = 96 * 1024;

export class HttpNarrativeSummaryPort implements NarrativeSummaryPort {
  constructor(
    private readonly gatewayUrl: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async summarize(
    request: NarrativeSummaryRequest,
    signal?: AbortSignal,
  ): Promise<NarrativeSummaryResponse> {
    const response = await this.fetcher(`${this.gatewayUrl}/v1/ai/narrative-summary`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(request),
      credentials: 'same-origin',
      ...(signal === undefined ? {} : { signal }),
    });
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
      throw new RangeError('Narrative summary response is too large');
    }
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      if (!response.ok) throw new AiGatewayRequestError(response.status, null);
      throw new TypeError('Narrative summary response is not JSON');
    }
    if (!response.ok) throw new AiGatewayRequestError(response.status, null);
    return parseNarrativeSummaryResponse(request, value);
  }
}

export class UnavailableNarrativeSummaryPort implements NarrativeSummaryPort {
  summarize(): Promise<NarrativeSummaryResponse> {
    return Promise.reject(new Error('Live narrative summary is unavailable'));
  }
}
