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
const MAX_DIAGNOSTIC_CHARS = 240;
const DIAGNOSTIC_STAGES = [
  'json_decode',
  'contract_validation',
  'gateway_validation',
  'provider_http',
  'provider_transport',
] as const;

export interface AiGatewayDiagnostic {
  readonly stage: (typeof DIAGNOSTIC_STAGES)[number];
  readonly repairAttempted: boolean;
  readonly initialIssue: string;
  readonly finalIssue?: string;
}

export class AiGatewayRequestError extends Error {
  override readonly name = 'AiGatewayRequestError';

  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly diagnostic: AiGatewayDiagnostic | null = null,
  ) {
    super(`AI gateway request failed with status ${status}${code === null ? '' : ` (${code})`}`);
  }
}

function boundedIssue(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_DIAGNOSTIC_CHARS
    ? value
    : null;
}

function errorDetails(value: unknown): {
  readonly code: string | null;
  readonly diagnostic: AiGatewayDiagnostic | null;
} {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { code: null, diagnostic: null };
  }
  const error = (value as Record<string, unknown>).error;
  if (typeof error !== 'object' || error === null || Array.isArray(error)) {
    return { code: null, diagnostic: null };
  }
  const object = error as Record<string, unknown>;
  const code = (error as Record<string, unknown>).code;
  const parsedCode = typeof code === 'string' && code.length <= 80 ? code : null;
  const rawDiagnostic = object.diagnostic;
  if (typeof rawDiagnostic !== 'object' || rawDiagnostic === null || Array.isArray(rawDiagnostic)) {
    return { code: parsedCode, diagnostic: null };
  }
  const diagnostic = rawDiagnostic as Record<string, unknown>;
  const initialIssue = boundedIssue(diagnostic.initialIssue);
  const finalIssue =
    diagnostic.finalIssue === undefined ? undefined : boundedIssue(diagnostic.finalIssue);
  if (
    typeof diagnostic.stage !== 'string' ||
    !DIAGNOSTIC_STAGES.includes(diagnostic.stage as (typeof DIAGNOSTIC_STAGES)[number]) ||
    typeof diagnostic.repairAttempted !== 'boolean' ||
    initialIssue === null ||
    finalIssue === null
  ) {
    return { code: parsedCode, diagnostic: null };
  }
  return {
    code: parsedCode,
    diagnostic: {
      stage: diagnostic.stage as AiGatewayDiagnostic['stage'],
      repairAttempted: diagnostic.repairAttempted,
      initialIssue,
      ...(finalIssue === undefined ? {} : { finalIssue }),
    },
  };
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
  if (!response.ok) {
    const details = errorDetails(value);
    throw new AiGatewayRequestError(response.status, details.code, details.diagnostic);
  }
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
      credentials: 'same-origin',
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
      credentials: 'same-origin',
      ...(signal === undefined ? {} : { signal }),
    });
    return assertAiWorldEvolutionResponseMatchesRequest(
      request,
      parseAiWorldEvolutionResponse(await checkedJson(response)),
    );
  }
}
