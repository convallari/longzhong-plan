import type {
  AiSceneArbitrationRequest,
  AiWorldEvolutionRequest,
  CharacterId,
  SaveSlotId,
  SceneId,
  WorldPauseReason,
  WorldInteractionStage,
} from '@longzhong/contracts';

export type Act3WorldSaveSlotSummary =
  | {
      readonly slotId: SaveSlotId;
      readonly updatedAtMs: null;
      readonly sceneId: null;
      readonly compatible: false;
      readonly readable: false;
      readonly paused: true;
      readonly completed: false;
    }
  | {
      readonly slotId: SaveSlotId;
      readonly updatedAtMs: number;
      readonly sceneId: SceneId;
      readonly compatible: boolean;
      readonly readable: true;
      readonly paused: boolean;
      readonly completed: boolean;
    };

export interface Act3WorldEventView {
  readonly eventId: string;
  readonly revision: number;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly actorName: string;
  readonly kind: 'player' | 'character' | 'environment' | 'history';
  readonly beats: readonly Act3WorldEventBeatView[];
  readonly sceneBoundaryKey: string;
  readonly scenePresentation: Act3WorldScenePresentation;
  /** Scene reached by this event; individual segment views already carry their exact context. */
  readonly destinationSceneBoundaryKey: string;
  readonly destinationScenePresentation: Act3WorldScenePresentation;
}

export interface Act3WorldEventBeatView {
  readonly beatIndex: number;
  readonly kind: 'player_input' | 'dialogue' | 'stage_direction' | 'ambient_voice' | 'system';
  readonly phase: 'current_scene' | 'action_result';
  readonly lineKind: 'dialogue' | 'narration' | 'ambient_voice' | 'system' | 'thought';
  readonly speakerName: string | null;
  readonly text: string;
  readonly sceneBoundaryKey: string;
  readonly scenePresentation: Act3WorldScenePresentation;
}

export interface Act3WorldScenePresentation {
  readonly chapterLabel: string;
  readonly title: string;
  readonly progressLabel: string;
  readonly observation: string;
  readonly presentCharacterNames: readonly string[];
  readonly objectiveLabel: string;
  readonly dutyLabel: string | null;
  readonly folio: {
    readonly left: number;
    readonly right: number;
  };
  readonly interaction: {
    readonly label: string;
    readonly prompt: string;
    readonly placeholder: string;
    readonly maxLength: number;
    readonly submitLabel: string;
    readonly continueLabel: string;
    readonly continueSummary: string;
  };
}

export interface Act3WorldRelationshipView {
  readonly characterId: CharacterId;
  readonly characterName: string;
  readonly present: boolean;
  readonly publicRole: string;
  readonly baseRelationToPlayer: string;
  readonly attitude: string;
  readonly manifestedRecognition: string;
  readonly recentEvidence: readonly {
    readonly summary: string;
  }[];
  readonly visibleOpenMatters: readonly string[];
}

export interface Act3WorldDutyView {
  readonly dutyId: string;
  readonly label: string;
}

export interface Act3WorldHistoryEntryView {
  readonly attractorId: string;
  readonly title: string;
}

export interface Act3WorldRuntimeView {
  readonly contentVersion: string;
  readonly sceneId: SceneId;
  readonly revision: number;
  readonly paused: boolean;
  readonly pauseReason: WorldPauseReason | null;
  readonly interactionStage: WorldInteractionStage | null;
  readonly location: {
    readonly locationId: string;
    readonly label: string;
    readonly description: string;
  };
  readonly events: readonly Act3WorldEventView[];
  readonly relationships: readonly Act3WorldRelationshipView[];
  readonly historyEntries: readonly Act3WorldHistoryEntryView[];
  readonly duties: readonly Act3WorldDutyView[];
  readonly scenePresentation: Act3WorldScenePresentation;
  readonly completed: boolean;
}

export interface Act3WorldStep {
  readonly view: Act3WorldRuntimeView;
  readonly request: AiWorldEvolutionRequest | null;
}

export interface Act3WorldInteractionStep {
  readonly view: Act3WorldRuntimeView;
  readonly arbitrationRequest: AiSceneArbitrationRequest;
}
