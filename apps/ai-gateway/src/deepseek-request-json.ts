import { ProviderFailure } from './provider-failure';
import {
  jsonDecodeDiagnostic,
  providerHttpDiagnostic,
  providerTransportDiagnostic,
} from './provider-diagnostic';

export type DeepSeekFetcher = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface DeepSeekRequestConfig {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher: DeepSeekFetcher;
  readonly maxTokens: number;
}

function parseContent(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('DeepSeek response must be an object');
  }
  const choices = (value as Record<string, unknown>).choices;
  if (!Array.isArray(choices) || choices.length < 1) {
    throw new TypeError('DeepSeek response is empty');
  }
  const first = choices[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    throw new TypeError('DeepSeek response choice is invalid');
  }
  const message = (first as Record<string, unknown>).message;
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    throw new TypeError('DeepSeek response message is invalid');
  }
  const content = (message as Record<string, unknown>).content;
  if (typeof content !== 'string' || content.length < 2 || content.length > 16_384) {
    throw new TypeError('DeepSeek response content is invalid');
  }
  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('DeepSeek JSON content must be an object');
  }
  return parsed as Record<string, unknown>;
}

async function requestJson(
  config: DeepSeekRequestConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await config.fetcher(config.endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.2,
        max_tokens: config.maxTokens,
        response_format: { type: 'json_object' },
        thinking: { type: 'disabled' },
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
    if (response.status === 401 || response.status === 403) {
      throw new ProviderFailure('access_denied', undefined, diagnostic);
    }
    if (response.status === 429) throw new ProviderFailure('rate_limited', undefined, diagnostic);
    throw new ProviderFailure('unavailable', undefined, diagnostic);
  }
  try {
    return parseContent(await response.json());
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new ProviderFailure('invalid_response', undefined, jsonDecodeDiagnostic(false));
  }
}

export async function requestJsonWithOneStructuralRetry(
  config: DeepSeekRequestConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  try {
    return await requestJson(config, messages, signal);
  } catch (error) {
    if (!(error instanceof ProviderFailure) || error.kind !== 'invalid_response') throw error;
    try {
      return await requestJson(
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
    } catch (finalError) {
      if (finalError instanceof ProviderFailure && finalError.kind === 'invalid_response') {
        throw new ProviderFailure('invalid_response', undefined, jsonDecodeDiagnostic(true));
      }
      throw finalError;
    }
  }
}
