import type { AiGatewayOptions, AiGatewayProvider } from '../../apps/ai-gateway/src/index';
import type {
  AiDialogueRequest,
  AiDialogueResponse,
  AiIntentCandidateRequest,
  AiIntentCandidateResponse,
} from '../../packages/contracts/src/index';

export const allowedOrigin = 'https://game.longzhong.test';

export function gatewayOptions(
  provider: AiGatewayProvider,
  overrides: Omit<AiGatewayOptions, 'allowedOrigins' | 'clock' | 'provider'> = {},
): AiGatewayOptions {
  return {
    provider,
    clock: { nowMs: () => 1_786_000_000_000 },
    allowedOrigins: [allowedOrigin],
    ...overrides,
  };
}

export function intentPayload(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 1,
    requestId: 'request.gateway.intent.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-watch',
    speakerId: 'zhang-fei',
    playerText: '三将军是替主公不平，但主公既然下令，我们先守好门外。',
    allowedIntents: [
      {
        intentId: 'intent.zhangfei.restate-lord-order',
        label: '先守主公之令',
        description: '承认张飞的担忧，同时重申当前命令。',
      },
      {
        intentId: 'intent.zhangfei.redirect-to-guard-duty',
        label: '先把外围守好',
        description: '把不满转成具体守卫行动。',
      },
    ],
    visibleFacts: [
      {
        key: 'fact.act4.fire-threat-restrained-by-guanyu',
        value: true,
        disclosure: 'confirmed_result',
      },
    ],
    ...overrides,
  };
}

export function dialoguePayload(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 2,
    requestId: 'request.gateway.dialogue.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-duty',
    speakerId: 'zhang-fei',
    intentId: 'intent.zhangfei.restate-lord-order',
    visibleFacts: [
      {
        key: 'fact.act4.confirmed-zhangfei-intent',
        value: 'intent.zhangfei.restate-lord-order',
        disclosure: 'confirmed_result',
      },
    ],
    playerText: '三将军是替主公不平，但我们先守令。',
    maxCharacters: 160,
    ...overrides,
  };
}

export function dialogueResponse(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 2,
    requestId: 'request.gateway.dialogue.001',
    line: {
      speakerId: 'zhang-fei',
      text: '命令我听得见。且看你能不能把门外看住。',
      emotion: 'firm',
      citedFactIds: ['fact.act4.confirmed-zhangfei-intent'],
    },
    ...overrides,
  };
}

export function postRequest(
  path: '/v1/ai/dialogue' | '/v1/ai/intent',
  body: unknown,
  options: { readonly origin?: string | null; readonly signal?: AbortSignal } = {},
): Request {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (options.origin !== null) headers.set('origin', options.origin ?? allowedOrigin);
  return new Request(`https://gateway.longzhong.test${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}

export class DeterministicProvider implements AiGatewayProvider {
  intentCalls: AiIntentCandidateRequest[] = [];
  dialogueCalls: AiDialogueRequest[] = [];
  intentImplementation: (
    request: AiIntentCandidateRequest,
    signal: AbortSignal,
  ) => Promise<unknown> = async (request) =>
    ({
      contractVersion: 1,
      requestId: request.requestId,
      candidateIntentId: request.allowedIntents[0]?.intentId ?? null,
      confidence: 'high',
    }) satisfies AiIntentCandidateResponse;
  dialogueImplementation: (request: AiDialogueRequest, signal: AbortSignal) => Promise<unknown> =
    async (request) =>
      ({
        contractVersion: 2,
        requestId: request.requestId,
        line: {
          speakerId: request.speakerId,
          text: '命令我听得见。且看你能不能把门外看住。',
          emotion: 'firm',
          citedFactIds: request.visibleFacts.map((fact) => fact.key),
        },
      }) satisfies AiDialogueResponse;

  async classifyIntent(request: AiIntentCandidateRequest, signal: AbortSignal): Promise<unknown> {
    this.intentCalls.push(request);
    return this.intentImplementation(request, signal);
  }

  async generateDialogue(request: AiDialogueRequest, signal: AbortSignal): Promise<unknown> {
    this.dialogueCalls.push(request);
    return this.dialogueImplementation(request, signal);
  }
}

export async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}
