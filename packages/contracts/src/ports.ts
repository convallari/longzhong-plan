import type { SaveEnvelope } from './save';
import type { AiWorldEvolutionRequest, AiWorldEvolutionResponse } from './ai-world';
import type { AiSceneArbitrationRequest, AiSceneArbitrationResponse } from './ai-scene-arbitration';
import type { SaveSlotId } from './ids';

export interface Clock {
  nowMs(): number;
}

export interface RandomSource {
  next(): number;
}

export interface WorldAiPort {
  arbitrateScene(
    request: AiSceneArbitrationRequest,
    signal?: AbortSignal,
  ): Promise<AiSceneArbitrationResponse>;
  evolveWorld(
    request: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse>;
}

export interface SavePort {
  listSlots(): Promise<readonly SaveSlotId[]>;
  read(slotId: SaveSlotId): Promise<SaveEnvelope | null>;
  write(save: SaveEnvelope): Promise<void>;
  delete(slotId: SaveSlotId): Promise<void>;
}

export interface TelemetryEvent {
  readonly name: string;
  readonly properties: Readonly<Record<string, boolean | number | string>>;
}

export interface TelemetryPort {
  emit(event: TelemetryEvent): void;
}
