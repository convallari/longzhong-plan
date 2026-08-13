import type {
  AiSceneArbitrationResponse,
  AiWorldEvolutionResponse,
  WorldAiPort,
} from '@longzhong/contracts';

/** Fails visibly when live configuration is absent; it never invents a response. */
export class UnavailableWorldAiPort implements WorldAiPort {
  arbitrateScene(): Promise<AiSceneArbitrationResponse> {
    return Promise.reject(new Error('Live AI scene arbitration is unavailable'));
  }
  evolveWorld(): Promise<AiWorldEvolutionResponse> {
    return Promise.reject(new Error('Live AI gateway is not configured'));
  }
}
