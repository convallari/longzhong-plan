import type { AiGatewayOptions, AiGatewayProvider } from '../../apps/ai-gateway/src/index';
import type {
  AiDialogueRequest,
  AiDialogueResponse,
  AiInteractionCandidateRequest,
  AiInteractionCandidateResponse,
} from '../../packages/contracts/src/index';
import { TEST_AI_SPEAKER_CONTEXT, testAiFact } from '../ai-fixtures';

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

export function interactionPayload(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 3,
    requestId: 'request.gateway.interaction.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    playerText: '三将军是替主公不平，但主公既然下令，我们先守好门外。',
    allowedCandidates: [
      {
        candidateId: 'candidate.zhangfei.restate-lord-order',
        kind: 'expression',
        label: '先守主公之令',
        description: '承认张飞的担忧，同时重申当前命令。',
      },
      {
        candidateId: 'candidate.zhangfei.redirect-to-guard-duty',
        kind: 'expression',
        label: '先把外围守好',
        description: '把不满转成具体守卫行动。',
      },
    ],
    visibleFacts: [
      testAiFact(
        'fact.act4.fire-threat-restrained-by-guanyu',
        true,
        'confirmed_result',
        '张飞说过要放火，已被关羽劝住。',
      ),
    ],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
    ...overrides,
  };
}

export function dialoguePayload(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 6,
    requestId: 'request.gateway.dialogue.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    turnKind: 'confirmed_action',
    candidateId: 'candidate.zhangfei.restate-lord-order',
    visibleFacts: [
      testAiFact(
        'fact.act4.confirmed-zhangfei-intent',
        'intent.zhangfei.restate-lord-order',
        'player_supplied',
        '这名亲卫回应应先守刘备之令。',
      ),
    ],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
    playerText: '三将军是替主公不平，但我们先守令。',
    maxCharacters: 160,
    ...overrides,
  };
}

export function dialogueResponse(overrides: Record<string, unknown> = {}) {
  return {
    contractVersion: 6,
    requestId: 'request.gateway.dialogue.001',
    line: {
      speakerId: 'zhang-fei',
      text: '命令我听得见。且看你能不能把门外看住。',
      emotion: 'firm',
      citedFactIds: ['fact.act4.confirmed-zhangfei-intent'],
    },
    observableReaction: '张飞把目光压在你身上，神色仍硬。',
    transitionText: '他朝外侧人马一抬下巴，等你把话落到行动。',
    ...overrides,
  };
}

export function postRequest(
  path: '/v1/ai/dialogue' | '/v1/ai/interaction',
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
  intentCalls: AiInteractionCandidateRequest[] = [];
  dialogueCalls: AiDialogueRequest[] = [];
  intentImplementation: (
    request: AiInteractionCandidateRequest,
    signal: AbortSignal,
  ) => Promise<unknown> = async (request) =>
    ({
      contractVersion: 3,
      requestId: request.requestId,
      candidateId: request.allowedCandidates[0]?.candidateId ?? null,
      confidence: 'high',
    }) satisfies AiInteractionCandidateResponse;
  dialogueImplementation: (request: AiDialogueRequest, signal: AbortSignal) => Promise<unknown> =
    async (request) =>
      ({
        contractVersion: 6,
        requestId: request.requestId,
        line: {
          speakerId: request.speakerId,
          text: '命令我听得见。且看你能不能把门外看住。',
          emotion: 'firm',
          citedFactIds: request.visibleFacts.map((fact) => fact.key),
        },
        observableReaction: '张飞抱起双臂，目光仍停在这名亲卫身上。',
        transitionText: '他朝人马聚集处一抬下巴，等着看下一步。',
      }) satisfies AiDialogueResponse;

  async classifyInteraction(
    request: AiInteractionCandidateRequest,
    signal: AbortSignal,
  ): Promise<unknown> {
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
