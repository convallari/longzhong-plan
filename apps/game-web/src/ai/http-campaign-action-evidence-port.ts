import {
  parseCampaignEvidenceAssessmentResponse,
  type CampaignActionEvidencePort,
  type CampaignEvidenceAssessmentRequest,
  type CampaignEvidenceAssessmentResponse,
} from '@longzhong/contracts';

import { AiGatewayRequestError } from './http-world-ai-port';

const MAX_JSON_BYTES = 64 * 1024;

export class CampaignEvidenceRequestError extends AiGatewayRequestError {}

function errorCode(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const error = (value as Record<string, unknown>).error;
  if (typeof error !== 'object' || error === null || Array.isArray(error)) return null;
  const code = (error as Record<string, unknown>).code;
  return typeof code === 'string' && code.length <= 80 ? code : null;
}

export class HttpCampaignActionEvidencePort implements CampaignActionEvidencePort {
  constructor(
    private readonly gatewayUrl: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async assess(
    request: CampaignEvidenceAssessmentRequest,
    signal?: AbortSignal,
  ): Promise<CampaignEvidenceAssessmentResponse> {
    const response = await this.fetcher(`${this.gatewayUrl}/v1/ai/campaign-action-evidence`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(request),
      credentials: 'same-origin',
      ...(signal === undefined ? {} : { signal }),
    });
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
      throw new RangeError('Campaign action evidence response is too large');
    }
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      if (!response.ok) throw new AiGatewayRequestError(response.status, null);
      throw new TypeError('Campaign action evidence response is not JSON');
    }
    if (!response.ok) {
      throw new CampaignEvidenceRequestError(response.status, errorCode(value));
    }
    return parseCampaignEvidenceAssessmentResponse(request, value);
  }
}

export class UnavailableCampaignActionEvidencePort implements CampaignActionEvidencePort {
  assess(): Promise<CampaignEvidenceAssessmentResponse> {
    return Promise.reject(new Error('Live campaign action evidence assessment is unavailable'));
  }
}
