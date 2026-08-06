import type { AiDialogueRequest, AiDialogueResponse } from './ai';
import type { SaveEnvelope } from './save';
import type { SaveSlotId } from './ids';

export interface Clock {
  nowMs(): number;
}

export interface RandomSource {
  next(): number;
}

export interface AiPort {
  generateDialogue(request: AiDialogueRequest): Promise<AiDialogueResponse>;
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
