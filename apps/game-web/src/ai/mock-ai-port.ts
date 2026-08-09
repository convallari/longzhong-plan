import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTENT_CONTRACT_VERSION,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiIntentCandidateRequest,
  parseAiIntentCandidateResponse,
  type AiDialogueRequest,
  type AiDialogueStreamEvent,
  type AiIntentCandidateRequest,
  type AiIntentCandidateResponse,
  type AiPort,
  type IntentId,
} from '@longzhong/contracts';

function ensureActive(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

function candidateFor(request: AiIntentCandidateRequest): IntentId | null {
  const normalized = request.playerText.replaceAll(/\s/g, '');
  const desired = normalized.match(/马|外围|山口|通路/u)
    ? 'intent.zhangfei.redirect-to-guard-duty'
    : normalized.match(/不知|不敢断|不评|亲见/u)
      ? 'intent.zhangfei.reserve-judgment'
      : normalized.match(/不必等|别等|烧|不耐/u)
        ? 'intent.zhangfei.echo-impatience'
        : normalized.match(/主公|吩咐|守令|等候/u)
          ? 'intent.zhangfei.restate-lord-order'
          : null;
  return request.allowedIntents.find((intent) => intent.intentId === desired)?.intentId ?? null;
}

function replyFor(intentId: IntentId): string {
  if (intentId === 'intent.zhangfei.redirect-to-guard-duty') {
    return '这话还算实在。你去看住马匹和山口，莫让门前再添乱。';
  }
  if (intentId === 'intent.zhangfei.reserve-judgment') {
    return '没亲见便不乱断，也好。你守住门首，我倒要看看他醒后有何本事。';
  }
  if (intentId === 'intent.zhangfei.echo-impatience') {
    return '你也替我不平？话先别说满。主公有令，你若真懂，便把门外的事做稳。';
  }
  return '俺正是替哥哥憋屈。既是哥哥的令，便再等；你先把门首守好。';
}

export class MockAiPort implements AiPort {
  async classifyIntent(
    requestInput: AiIntentCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiIntentCandidateResponse> {
    ensureActive(signal);
    const request = parseAiIntentCandidateRequest(requestInput);
    const candidateIntentId = candidateFor(request);
    return parseAiIntentCandidateResponse({
      contractVersion: AI_INTENT_CONTRACT_VERSION,
      requestId: request.requestId,
      candidateIntentId,
      confidence: candidateIntentId === null ? 'low' : 'high',
    });
  }

  async *streamDialogue(
    requestInput: AiDialogueRequest,
    signal?: AbortSignal,
  ): AsyncIterable<AiDialogueStreamEvent> {
    ensureActive(signal);
    const request = parseAiDialogueRequest(requestInput);
    const text = replyFor(request.intentId).slice(0, request.maxCharacters);
    const response = parseAiDialogueResponse({
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      requestId: request.requestId,
      line: {
        speakerId: request.speakerId,
        text,
        emotion: 'firm',
        citedFactIds: [],
      },
    });
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'start',
      requestId: request.requestId,
    };
    ensureActive(signal);
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'text_delta',
      requestId: request.requestId,
      text,
    };
    ensureActive(signal);
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'complete',
      requestId: request.requestId,
      response,
    };
  }
}
