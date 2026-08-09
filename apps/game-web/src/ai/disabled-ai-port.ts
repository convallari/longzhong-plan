import type {
  AiDialogueRequest,
  AiDialogueStreamEvent,
  AiInteractionCandidateRequest,
  AiInteractionCandidateResponse,
  AiPort,
} from '@longzhong/contracts';

export class DisabledAiPort implements AiPort {
  classifyInteraction(
    request: AiInteractionCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiInteractionCandidateResponse> {
    void request;
    void signal;
    return Promise.reject(new Error('AI interaction classification is disabled'));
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
