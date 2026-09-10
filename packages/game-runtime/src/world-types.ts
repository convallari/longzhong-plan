import type {
  AiSceneArbitrationRequest,
  AiWorldEvolutionRequest,
  CharacterId,
  SaveSlotId,
  SceneId,
  WorldPauseReason,
  WorldInteractionStage,
} from '@longzhong/contracts';
import type { MiniGameResult } from '@longzhong/contracts';

export type CampaignWorldSaveSlotSummary =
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

export interface CampaignWorldEventView {
  readonly eventId: string;
  readonly revision: number;
  readonly actorId: CharacterId | 'player' | 'environment';
  readonly actorName: string;
  readonly kind: 'player' | 'character' | 'environment' | 'history';
  readonly visibility: 'character_experience' | 'reader_interlude';
  readonly beats: readonly CampaignWorldEventBeatView[];
  readonly sceneBoundaryKey: string;
  readonly scenePresentation: CampaignWorldScenePresentation;
  /** Scene reached by this event; individual segment views already carry their exact context. */
  readonly destinationSceneBoundaryKey: string;
  readonly destinationScenePresentation: CampaignWorldScenePresentation;
}

export interface CampaignWorldEventBeatView {
  readonly beatIndex: number;
  readonly kind: 'player_input' | 'dialogue' | 'stage_direction' | 'ambient_voice' | 'system';
  readonly phase: 'current_scene' | 'action_result';
  readonly lineKind: 'dialogue' | 'narration' | 'ambient_voice' | 'system' | 'thought';
  readonly speakerName: string | null;
  readonly speakerDelivery: string | null;
  readonly text: string;
  readonly sceneBoundaryKey: string;
  readonly scenePresentation: CampaignWorldScenePresentation;
}

export interface CampaignWorldScenePresentation {
  readonly actId: string;
  readonly actOrdinal: number;
  readonly sceneId: string;
  readonly chapterLabel: string;
  readonly observation: string;
  readonly presentCharacterNames: readonly string[];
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
  };
}

export interface CampaignWorldPortraitView {
  readonly assetId: string;
  readonly src: string;
  readonly alt: string;
  readonly objectPosition: string;
}

export interface CampaignWorldRelationshipView {
  readonly characterId: CharacterId;
  readonly characterName: string;
  readonly present: boolean;
  readonly publicRole: string;
  readonly baseRelationToPlayer: string;
  readonly attitude: string;
  readonly manifestedRecognition: string;
  readonly portrait: CampaignWorldPortraitView | null;
  readonly recentEvidence: readonly {
    readonly summary: string;
  }[];
  readonly visibleOpenMatters: readonly string[];
}

export interface CampaignWorldJournalEntryView {
  readonly entryId: string;
  readonly kind: 'allusion' | 'artifact';
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly context: string;
  readonly significance: string;
  readonly sourceLabel: string;
  readonly knowledgeBoundary: string | null;
  readonly relatedCharacters: readonly {
    readonly characterId: CharacterId;
    readonly characterName: string;
    readonly portrait: CampaignWorldPortraitView | null;
  }[];
}

export interface CampaignWorldDutyView {
  readonly dutyId: string;
  readonly label: string;
}

export interface CampaignWorldMiniGameView {
  readonly scenarioId: string;
  readonly minigameId: string;
  readonly hookId: string;
  readonly title: string;
  readonly description: string;
  readonly status: 'available' | 'issued' | 'consumed' | 'technical_failed';
  readonly runId: string | null;
  readonly result:
    | (Pick<MiniGameResult, 'outcome' | 'score' | 'tags'> & {
        readonly metricEffect: {
          readonly metricId: CampaignWorldMetricView['metricId'];
          readonly metricLabel: string;
          readonly delta: number;
        } | null;
      })
    | null;
}

export interface CampaignWorldHistoryEntryView {
  readonly attractorId: string;
  readonly title: string;
}

export interface CampaignWorldOriginalTextView {
  readonly originalTextId: string;
  readonly actId: string;
  readonly title: string;
  readonly scopeNote: string;
  readonly paragraphs: readonly string[];
  readonly sourceWork: string;
  readonly sourceChapter: string;
  readonly sourceChapterTitle: string;
  readonly sourceEdition: string;
  readonly sourceUrl: string;
}

export interface CampaignWorldMetricView {
  readonly metricId: 'insight' | 'execution' | 'coordination' | 'integrity';
  readonly label: string;
  readonly value: number;
}

export interface CampaignWorldMetricEvidenceView {
  readonly evidenceId: string;
  readonly actId: string;
  readonly metricId: CampaignWorldMetricView['metricId'];
  readonly metricLabel: string;
  readonly delta: number;
  readonly reason: string;
  readonly priorValue: number;
  readonly resultingValue: number;
}

export interface CampaignWorldRecapView {
  readonly actId: string;
  readonly actLabel: string;
  readonly actTitle: string;
  readonly actOrdinal: number;
  readonly status: 'pending' | 'ready' | 'failed';
  readonly text: string | null;
  readonly facts: readonly {
    readonly sourceId: string;
    readonly category: string;
    readonly text: string;
  }[];
}

export type CampaignWorldMediaView =
  | {
      readonly mediaId: string;
      readonly kind: 'image';
      readonly layout: 'wide-10-3' | 'portrait-2-3';
      readonly src: string;
      readonly alt: string;
      readonly caption: string;
      readonly narrative: readonly string[];
      readonly objectPosition: string;
    }
  | {
      readonly mediaId: string;
      readonly kind: 'placeholder';
      readonly layout: 'wide-10-3' | 'portrait-2-3';
      readonly alt: string;
      readonly caption: string;
      readonly narrative: readonly string[];
      readonly brief: string;
    }
  | {
      readonly mediaId: string;
      readonly kind: 'strategy_map';
      readonly layout: 'strategy-map';
      readonly alt: string;
      readonly caption: string;
      readonly narrative: readonly string[];
      readonly backdrop?: {
        readonly mediaId: string;
        readonly src: string;
        readonly alt: string;
        readonly objectPosition: string;
      };
    };

interface CampaignBookPageBase {
  readonly pageId: string;
  readonly actId: string;
  readonly actLabel: string;
  readonly actTitle: string;
  readonly actOrdinal: number;
  readonly folio: { readonly left: number; readonly right: number };
}

export type CampaignBookPageView =
  | (CampaignBookPageBase & {
      readonly kind: 'scene';
      readonly presentation: CampaignWorldScenePresentation;
      readonly eventIds: readonly string[];
      readonly interactive: boolean;
      readonly visual: CampaignWorldMediaView;
    })
  | (CampaignBookPageBase & {
      readonly kind: 'media';
      readonly media: CampaignWorldMediaView;
      readonly role: 'act_intro' | 'story_illustration';
      readonly priorRecap: CampaignWorldRecapView | null;
    })
  | (CampaignBookPageBase & {
      readonly kind: 'recap';
      readonly recap: CampaignWorldRecapView;
      readonly visual: CampaignWorldMediaView;
      readonly current: boolean;
    });

export interface CampaignWorldRuntimeView {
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
  readonly events: readonly CampaignWorldEventView[];
  readonly relationships: readonly CampaignWorldRelationshipView[];
  readonly historyEntries: readonly CampaignWorldHistoryEntryView[];
  readonly journalEntries: readonly CampaignWorldJournalEntryView[];
  readonly originalTextEntries: readonly CampaignWorldOriginalTextView[];
  readonly duties: readonly CampaignWorldDutyView[];
  readonly miniGame: CampaignWorldMiniGameView | null;
  readonly scenePresentation: CampaignWorldScenePresentation;
  /** Stable reading order for act introductions, dialogue workbenches and settlement leaves. */
  readonly bookPages: readonly CampaignBookPageView[];
  readonly act: {
    readonly actId: string;
    readonly label: string;
    readonly title: string;
    readonly ordinal: number;
    readonly total: number;
  };
  readonly media: CampaignWorldMediaView | null;
  readonly metrics: readonly CampaignWorldMetricView[];
  readonly recentMetricEvidence: readonly CampaignWorldMetricEvidenceView[];
  readonly action: {
    readonly phase:
      | 'awaiting_player'
      | 'awaiting_ai'
      | 'scene_can_advance'
      | 'repair_available'
      | 'ready_for_recap';
    readonly latestFeedback: string | null;
    readonly canSettle: boolean;
    readonly awaitingPlayerResponse: boolean;
    /** Null while paused or blocked; zero means the completed act should settle immediately. */
    readonly automaticAdvanceDelayMs: number | null;
    readonly pendingEvidenceInteractionId: string | null;
  };
  readonly recap: CampaignWorldRecapView | null;
  readonly actRecaps: readonly CampaignWorldRecapView[];
  readonly biography: {
    readonly status: 'pending' | 'ready' | 'failed';
    readonly text: string | null;
  };
  readonly campaignStatus: 'playing' | 'biography_pending' | 'completed';
  readonly completed: boolean;
}

export interface CampaignWorldStep {
  readonly view: CampaignWorldRuntimeView;
  readonly request: AiWorldEvolutionRequest | null;
}

export interface CampaignWorldInteractionStep {
  readonly view: CampaignWorldRuntimeView;
  readonly arbitrationRequest: AiSceneArbitrationRequest;
}

/** @deprecated Compatibility aliases for the sealed third-act vertical slice. */
export type Act3WorldSaveSlotSummary = CampaignWorldSaveSlotSummary;
export type Act3WorldEventView = CampaignWorldEventView;
export type Act3WorldEventBeatView = CampaignWorldEventBeatView;
export type Act3WorldScenePresentation = CampaignWorldScenePresentation;
export type Act3WorldRelationshipView = CampaignWorldRelationshipView;
export type Act3WorldDutyView = CampaignWorldDutyView;
export type Act3WorldHistoryEntryView = CampaignWorldHistoryEntryView;
export type Act3WorldRuntimeView = CampaignWorldRuntimeView;
export type Act3WorldStep = CampaignWorldStep;
export type Act3WorldInteractionStep = CampaignWorldInteractionStep;
