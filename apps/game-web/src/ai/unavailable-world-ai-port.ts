import type { AiWorldEvolutionResponse, WorldAiPort } from '@longzhong/contracts';

/** Fails visibly when live configuration is absent; it never invents a response. */
export class UnavailableWorldAiPort implements WorldAiPort {
  evolveWorld(): Promise<AiWorldEvolutionResponse> {
    return Promise.reject(new Error('Live AI gateway is not configured'));
  }
}
