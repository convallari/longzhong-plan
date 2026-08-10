import type {
  AiWorldEvolutionRequest,
  CharacterId,
  SaveSlotId,
  SceneId,
  WorldPauseReason,
} from '@longzhong/contracts';

export interface Act3WorldSaveSlotSummary {
  readonly slotId: SaveSlotId;
  readonly updatedAtMs: number;
  readonly sceneId: SceneId;
  readonly paused: boolean;
  readonly completed: boolean;
}

export interface Act3WorldEventView {
  readonly eventId: string;
  readonly revision: number;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly actorName: string;
  readonly kind: 'player' | 'character' | 'environment' | 'history';
  readonly text: string;
  readonly observableAction: string | null;
}

export interface Act3WorldRelationshipView {
  readonly characterId: CharacterId;
  readonly characterName: string;
  readonly present: boolean;
  readonly trust: number;
  readonly recentEvidence: readonly {
    readonly summary: string;
    readonly delta: number;
    readonly resultingTrust: number;
  }[];
}

export interface Act3WorldRuntimeView {
  readonly contentVersion: string;
  readonly sceneId: SceneId;
  readonly revision: number;
  readonly simulationTimeMs: number;
  readonly paused: boolean;
  readonly pauseReason: WorldPauseReason | null;
  readonly location: {
    readonly locationId: string;
    readonly label: string;
    readonly description: string;
  };
  readonly events: readonly Act3WorldEventView[];
  readonly relationships: readonly Act3WorldRelationshipView[];
  readonly nextAttractor: { readonly attractorId: string; readonly pressure: number } | null;
  readonly satisfiedAttractorIds: readonly string[];
  readonly dutyIds: readonly string[];
  readonly completed: boolean;
}

export interface Act3WorldStep {
  readonly view: Act3WorldRuntimeView;
  readonly request: AiWorldEvolutionRequest | null;
}
