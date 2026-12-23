import { ProviderFailure } from './provider-failure';
import {
  jsonDecodeDiagnostic,
  providerHttpDiagnostic,
  providerTransportDiagnostic,
  safeContractIssue,
} from './provider-diagnostic';
import {
  writeProviderFailureCapture,
  type AiProviderFailureCaptureContext,
  type AiProviderFailurePayloadKind,
  type AiProviderFailureCaptureSink,
} from './provider-failure-capture';

export type DeepSeekFetcher = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface DeepSeekRequestConfig {
  readonly bailian?: boolean;
  readonly endpoint: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher: DeepSeekFetcher;
  readonly maxTokens: number;
  readonly failureCaptureSink?: AiProviderFailureCaptureSink;
}

interface ProviderResponseSource {
  readonly payloadKind: 'message_content';
  readonly rawResponse: string;
  readonly structuralAttempt: 1 | 2;
}

class ProviderJsonFailure extends ProviderFailure {
  constructor(
    readonly rawResponse: string,
    readonly payloadKind: AiProviderFailurePayloadKind,
  ) {
    super('invalid_response', undefined, jsonDecodeDiagnostic(false));
  }
}

const providerResponseSources = new WeakMap<Record<string, unknown>, ProviderResponseSource>();

function jsonFailure(rawResponse: string, payloadKind: AiProviderFailurePayloadKind): never {
  throw new ProviderJsonFailure(rawResponse, payloadKind);
}

function parseContent(responseBody: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(responseBody) as unknown;
  } catch {
    return jsonFailure(responseBody, 'http_body');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return jsonFailure(responseBody, 'http_body');
  }
  const choices = (value as Record<string, unknown>).choices;
  if (!Array.isArray(choices) || choices.length < 1) {
    return jsonFailure(responseBody, 'http_body');
  }
  const first = choices[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    return jsonFailure(responseBody, 'http_body');
  }
  const message = (first as Record<string, unknown>).message;
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    return jsonFailure(responseBody, 'http_body');
  }
  const content = (message as Record<string, unknown>).content;
  if (typeof content !== 'string') {
    return jsonFailure(responseBody, 'http_body');
  }
  if (content.length < 2 || content.length > 16_384) {
    return jsonFailure(content, 'message_content');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(content) as unknown;
  } catch {
    return jsonFailure(content, 'message_content');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return jsonFailure(content, 'message_content');
  }
  const result = parsed as Record<string, unknown>;
  providerResponseSources.set(result, {
    payloadKind: 'message_content',
    rawResponse: content,
    structuralAttempt: 1,
  });
  return result;
}

async function quotaExhausted(response: Response): Promise<boolean> {
  if (response.status === 402) return true;
  if (response.status !== 403 && response.status !== 429) return false;
  try {
    const body = (await response.json()) as {
      code?: unknown;
      error?: { code?: unknown; type?: unknown };
    };
    const code = body.error?.code ?? body.code ?? body.error?.type;
    return code === 'AllocationQuota.FreeTierOnly' || code === 'insufficient_quota';
  } catch {
    return false;
  }
}

async function requestJson(
  config: DeepSeekRequestConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    const fetcher = config.fetcher;
    response = await fetcher(config.endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        max_tokens: config.maxTokens,
        response_format: { type: 'json_object' },
        ...(config.bailian ? { enable_thinking: false } : { thinking: { type: 'disabled' } }),
        stream: false,
      }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ProviderFailure('unavailable', undefined, providerTransportDiagnostic());
  }
  if (!response.ok) {
    const diagnostic = providerHttpDiagnostic(response.status);
    if (await quotaExhausted(response))
      throw new ProviderFailure('quota_exhausted', undefined, diagnostic);
    if (response.status === 401 || response.status === 403) {
      throw new ProviderFailure('access_denied', undefined, diagnostic);
    }
    if (response.status === 429) throw new ProviderFailure('rate_limited', undefined, diagnostic);
    throw new ProviderFailure('unavailable', undefined, diagnostic);
  }
  try {
    return parseContent(await response.text());
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new ProviderFailure('invalid_response', undefined, jsonDecodeDiagnostic(false));
  }
}

function captureJsonFailure(
  config: DeepSeekRequestConfig,
  context: AiProviderFailureCaptureContext,
  error: ProviderJsonFailure,
  structuralAttempt: 1 | 2,
): void {
  writeProviderFailureCapture(config.failureCaptureSink, {
    ...context,
    structuralAttempt,
    stage: 'json_decode',
    issue: jsonDecodeDiagnostic(false).initialIssue,
    payloadKind: error.payloadKind,
    rawResponse: error.rawResponse,
  });
}

export function captureContractFailure(
  config: DeepSeekRequestConfig,
  context: AiProviderFailureCaptureContext,
  content: Record<string, unknown>,
  error: unknown,
): void {
  const source = providerResponseSources.get(content);
  if (source === undefined) return;
  writeProviderFailureCapture(config.failureCaptureSink, {
    ...context,
    structuralAttempt: source.structuralAttempt,
    stage: 'contract_validation',
    issue: safeContractIssue(error),
    payloadKind: source.payloadKind,
    rawResponse: source.rawResponse,
  });
}

export async function requestJsonWithOneStructuralRetry(
  config: DeepSeekRequestConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
  context: AiProviderFailureCaptureContext,
): Promise<Record<string, unknown>> {
  try {
    return await requestJson(config, messages, signal);
  } catch (error) {
    if (!(error instanceof ProviderFailure) || error.kind !== 'invalid_response') throw error;
    if (error instanceof ProviderJsonFailure) captureJsonFailure(config, context, error, 1);
    try {
      const repaired = await requestJson(
        config,
        [
          ...messages,
          {
            role: 'user',
            content:
              '上一次输出不是完整、可解析的JSON，可能在结束前被截断。请压缩措辞，严格按既定字段和数量上限重新生成完整JSON；不要添加解释、Markdown或代码围栏。',
          },
        ],
        signal,
      );
      const source = providerResponseSources.get(repaired);
      if (source !== undefined) {
        providerResponseSources.set(repaired, { ...source, structuralAttempt: 2 });
      }
      return repaired;
    } catch (finalError) {
      if (finalError instanceof ProviderFailure && finalError.kind === 'invalid_response') {
        if (finalError instanceof ProviderJsonFailure) {
          captureJsonFailure(config, context, finalError, 2);
        }
        throw new ProviderFailure('invalid_response', undefined, jsonDecodeDiagnostic(true));
      }
      throw finalError;
    }
  }
}
