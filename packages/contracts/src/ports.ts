import type { SaveEnvelope } from './save';
import type { AiWorldEvolutionRequest, AiWorldEvolutionResponse } from './ai-world';
import type { AiSceneArbitrationRequest, AiSceneArbitrationResponse } from './ai-scene-arbitration';
import type { SaveSlotId } from './ids';
import type { NarrativeSummaryRequest, NarrativeSummaryResponse } from './narrative-summary';
import type { MiniGameLaunchRequest, MiniGameResult } from './minigame';
import type {
  CampaignEvidenceAssessmentRequest,
  CampaignEvidenceAssessmentResponse,
} from './campaign-evidence-assessment';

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

/** Supplier-neutral prose port. The response cannot mutate game state. */
export interface NarrativeSummaryPort {
  summarize(
    request: NarrativeSummaryRequest,
    signal?: AbortSignal,
  ): Promise<NarrativeSummaryResponse>;
}

/** Supplier-neutral qualitative assessment. Numerical and historical effects remain local. */
export interface CampaignActionEvidencePort {
  assess(
    request: CampaignEvidenceAssessmentRequest,
    signal?: AbortSignal,
  ): Promise<CampaignEvidenceAssessmentResponse>;
}

/**
 * Host-neutral mini-game port. The mini-game receives a launch request and can only return the
 * versioned result; the host never receives a WorldState reference and must not call AI ports.
 */
export interface MiniGamePort {
  launch(request: MiniGameLaunchRequest, signal?: AbortSignal): Promise<MiniGameResult>;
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
