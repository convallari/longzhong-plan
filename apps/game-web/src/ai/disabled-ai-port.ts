import type {
  AiDialogueRequest,
  AiDialogueStreamEvent,
  AiInteractionCandidateRequest,
  AiInteractionCandidateResponse,
  AiPort,
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  WorldAiPort,
} from '@longzhong/contracts';

export class DisabledAiPort implements AiPort, WorldAiPort {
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

  evolveWorld(
    request: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse> {
    void request;
    void signal;
    return Promise.reject(new Error('AI world evolution is disabled'));
  }
}
