import type {
  ActionId,
  ActId,
  AiVisibleFact,
  AiDialogueTurnKind,
  AiSpeakerContext,
  AssetId,
  ChapterId,
  CharacterId,
  InteractionCandidateId,
  SaveSlotId,
  SceneId,
} from '@longzhong/contracts';
import type {
  ContentHistoryEntryId,
  ContentInteractionMode,
  ContentLineId,
  ContentLineKind,
  ContentMediaAspectRatio,
  ContentOptionKind,
  ContentPageTemplate,
  ContentSelectionId,
  ContentSpeakerId,
  ContentSpreadId,
} from '@longzhong/chapter-content';

export interface FirstSliceRuntimeLine {
  readonly lineId: ContentLineId;
  readonly kind: ContentLineKind;
  readonly speakerId: ContentSpeakerId | null;
  readonly speakerName: string | null;
  readonly text: string;
}

export interface FirstSliceRuntimeOption {
  readonly candidateId: InteractionCandidateId;
  readonly actionId: ActionId;
  readonly kind: ContentOptionKind;
  readonly selectionId: ContentSelectionId | null;
  readonly label: string;
  readonly summary: string | null;
  readonly confirmationText: string;
  readonly suggested: boolean;
  readonly fallback: boolean;
}

export interface FirstSliceRuntimeDuty {
  readonly label: string;
  readonly summary: string;
}

export interface FirstSliceRuntimeMatter {
  readonly label: string;
  readonly summary: string;
}

export interface FirstSliceRuntimeHistoryEntry {
  readonly historyEntryId: ContentHistoryEntryId;
  readonly title: string;
  readonly recordedText: string;
  readonly playerMarginText: string;
}

export interface FirstSliceRuntimePlayerTurn {
  readonly turnId: string;
  readonly continuityId: string;
  readonly text: string;
}

export interface FirstSliceRuntimePage {
  readonly continuityId: string;
  readonly transition: 'stay' | 'turn';
  readonly template: ContentPageTemplate;
  readonly progressLabel: string | null;
  readonly media: {
    readonly assetId: AssetId | null;
    readonly status: 'ready' | 'placeholder';
    readonly aspectRatio: ContentMediaAspectRatio;
    readonly altText: string;
  } | null;
  readonly objective: {
    readonly label: string;
    readonly summary: string;
  } | null;
  readonly character: {
    readonly displayName: string;
    readonly surfaceIdentity: string;
    readonly presenceText: string;
    readonly observableReaction: string;
    readonly relationshipText: string;
    readonly rememberedItems: readonly string[];
  } | null;
}

export interface FirstSliceRuntimeInteraction {
  readonly modes: readonly ContentInteractionMode[];
  readonly participation: 'optional' | 'required';
  readonly freeText: null | {
    readonly maxLength: number;
    readonly prompt: string;
  };
  readonly respondingCharacterName: string | null;
  readonly idle: null | {
    readonly delayMs: number;
    readonly fallbackText: string;
    readonly observableReaction: string;
  };
}

export interface FirstSliceRuntimeView {
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly sceneTitle: string;
  readonly sequence: number;
  readonly chapterSummary: {
    readonly title: string;
    readonly subtitle: string;
    readonly premise: string;
    readonly startLabel: string;
  };
  readonly pagination: {
    readonly spreadId: ContentSpreadId;
    readonly index: number;
    readonly count: number;
    readonly leftFolio: number;
    readonly rightFolio: number;
    readonly canPrevious: boolean;
    readonly canNext: boolean;
  };
  readonly page: FirstSliceRuntimePage;
  readonly roleLabel: string | null;
  readonly activeDuties: readonly FirstSliceRuntimeDuty[];
  readonly openMatters: readonly FirstSliceRuntimeMatter[];
  readonly recapLines: readonly FirstSliceRuntimeLine[];
  readonly historyEntries: readonly FirstSliceRuntimeHistoryEntry[];
  readonly playerTurns: readonly FirstSliceRuntimePlayerTurn[];
  readonly interaction: FirstSliceRuntimeInteraction;
  readonly completion: null | 'third_visit_complete';
  readonly recentFeedbackLines: readonly FirstSliceRuntimeLine[];
  readonly lines: readonly FirstSliceRuntimeLine[];
  readonly options: readonly FirstSliceRuntimeOption[];
}

export type FirstSliceDispatchStatus = 'applied' | 'already_applied' | 'rejected';

export interface FirstSliceDispatchResult {
  readonly status: FirstSliceDispatchStatus;
  readonly view: FirstSliceRuntimeView;
  readonly savedAtMs: number | null;
  readonly aiExpression: FirstSliceAiExpression | null;
}

export interface FirstSliceAiExpression {
  readonly chapterId: ChapterId;
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly speakerId: CharacterId;
  readonly turnKind: AiDialogueTurnKind;
  readonly candidateId: InteractionCandidateId;
  readonly visibleFacts: readonly AiVisibleFact[];
  readonly speakerContext: AiSpeakerContext;
  readonly maxCharacters: number;
}

export const PRESENTATION_CURSOR_SCHEMA_VERSION = 1 as const;

export interface FirstSlicePresentationCursor {
  readonly schemaVersion: typeof PRESENTATION_CURSOR_SCHEMA_VERSION;
  readonly slotId: SaveSlotId;
  readonly contentVersion: string;
  readonly sceneId: SceneId;
  readonly spreadId: ContentSpreadId;
}

export interface PresentationCursorPort {
  read(slotId: SaveSlotId): Promise<unknown | null>;
  write(cursor: FirstSlicePresentationCursor): Promise<void>;
  delete(slotId: SaveSlotId): Promise<void>;
}

export type FirstSliceSaveSlotSummary =
  | {
      readonly status: 'ready';
      readonly slotId: SaveSlotId;
      readonly createdAtMs: number;
      readonly updatedAtMs: number;
      readonly actId: ActId;
      readonly sceneId: SceneId;
      readonly sceneTitle: string;
      readonly sequence: number;
    }
  | {
      readonly status: 'unavailable';
      readonly slotId: SaveSlotId;
      readonly reason: 'missing' | 'invalid' | 'incompatible';
    };
