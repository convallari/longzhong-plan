import type {
  AiDialogueRequest,
  AiDialogueStreamEvent,
  AiIntentCandidateRequest,
  AiIntentCandidateResponse,
} from './ai';
import type { SaveEnvelope } from './save';
import type { SaveSlotId } from './ids';

export interface Clock {
  nowMs(): number;
}

export interface RandomSource {
  next(): number;
}

export interface AiPort {
  classifyIntent(
    request: AiIntentCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiIntentCandidateResponse>;
  streamDialogue(
    request: AiDialogueRequest,
    signal?: AbortSignal,
  ): AsyncIterable<AiDialogueStreamEvent>;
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
