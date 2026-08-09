import type {
  AiDialogueRequest,
  AiDialogueStreamEvent,
  AiIntentCandidateRequest,
  AiIntentCandidateResponse,
  AiPort,
} from '@longzhong/contracts';

export class DisabledAiPort implements AiPort {
  classifyIntent(
    request: AiIntentCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiIntentCandidateResponse> {
    void request;
    void signal;
    return Promise.reject(new Error('AI intent classification is disabled'));
  }

  streamDialogue(
    request: AiDialogueRequest,
    signal?: AbortSignal,
  ): AsyncIterable<AiDialogueStreamEvent> {
    void request;
    void signal;
    return {
      [Symbol.asyncIterator]() {
        return {
          next: () => Promise.reject(new Error('AI dialogue generation is disabled')),
        };
      },
    };
  }
}
