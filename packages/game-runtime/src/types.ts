import type {
  ActionId,
  ActId,
  AiVisibleFact,
  AssetId,
  ChapterId,
  CharacterId,
  IntentId,
  SaveSlotId,
  SceneId,
} from '@longzhong/contracts';
import type {
  ContentOptionKind,
  ContentLineId,
  ContentLineKind,
  ContentMediaAspectRatio,
  ContentPageTemplate,
  ContentSelectionId,
  ContentSpeakerId,
} from '@longzhong/chapter-content';

export interface FirstSliceRuntimeLine {
  readonly lineId: ContentLineId;
  readonly kind: ContentLineKind;
  readonly speakerId: ContentSpeakerId | null;
  readonly speakerName: string | null;
  readonly text: string;
}

export interface FirstSliceRuntimeOption {
  readonly actionId: ActionId;
  readonly kind: ContentOptionKind;
  readonly selectionId: ContentSelectionId | null;
  readonly label: string;
  readonly summary: string | null;
}

export interface FirstSliceRuntimeDuty {
  readonly label: string;
  readonly summary: string;
}

export interface FirstSliceRuntimePage {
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
    readonly relationshipText: string;
    readonly knownItems: readonly string[];
    readonly knowledgeBoundary: string | null;
  } | null;
}

export interface FirstSliceRuntimeView {
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly sceneTitle: string;
  readonly sequence: number;
  readonly page: FirstSliceRuntimePage;
  readonly roleLabel: string | null;
  readonly activeDuties: readonly FirstSliceRuntimeDuty[];
  readonly recapLines: readonly FirstSliceRuntimeLine[];
  readonly interaction: 'awaiting_choice' | 'complete';
  readonly completion: null | 'third_visit_complete';
  readonly freeText: null | {
    readonly maxLength: number;
    readonly offlineBehavior: 'keep_draft_and_use_fixed_intent';
  };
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
  readonly intentId: IntentId;
  readonly visibleFacts: readonly AiVisibleFact[];
  readonly maxCharacters: number;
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
