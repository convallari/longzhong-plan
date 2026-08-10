import type {
  ActionId,
  ActId,
  AssetId,
  ChapterId,
  DutyId,
  FactId,
  InteractionCandidateId,
  JsonValue,
  MatterId,
  MemorySemanticId,
  RoleId,
  SceneId,
  EvaluationLevelId,
} from '@longzhong/contracts';

type Brand<T, Name extends string> = T & { readonly __brand: Name };

export const CONTENT_BUNDLE_SCHEMA_VERSION = 5 as const;
export const CONTENT_PRESENTATION_SCHEMA_VERSION = 6 as const;
export const CONTENT_LINE_KINDS = ['dialogue', 'narration', 'system', 'thought'] as const;
export const CONTENT_OPTION_KINDS = ['expression', 'question', 'action', 'continue'] as const;
export const CONTENT_PAGE_TEMPLATES = ['opening', 'narrative', 'dialogue', 'report'] as const;
export const CONTENT_PAGE_TRANSITIONS = ['stay', 'turn'] as const;
export const CONTENT_MEDIA_ASPECT_RATIOS = ['wide-10-3', 'portrait-2-3', 'inset-16-9'] as const;
export const CONTENT_INTERACTION_MODES = ['observe', 'ask', 'speak', 'act', 'continue'] as const;
export const CONTENT_INTERACTION_PARTICIPATION = ['optional', 'required'] as const;
export const CONTENT_INTERACTION_RESUME = ['stay', 'advance', 'return'] as const;

export type ContentLineKind = (typeof CONTENT_LINE_KINDS)[number];
export type ContentOptionKind = (typeof CONTENT_OPTION_KINDS)[number];
export type ContentPageTemplate = (typeof CONTENT_PAGE_TEMPLATES)[number];
export type ContentPageTransition = (typeof CONTENT_PAGE_TRANSITIONS)[number];
export type ContentMediaAspectRatio = (typeof CONTENT_MEDIA_ASPECT_RATIOS)[number];
export type ContentInteractionMode = (typeof CONTENT_INTERACTION_MODES)[number];
export type ContentInteractionParticipation = (typeof CONTENT_INTERACTION_PARTICIPATION)[number];
export type ContentInteractionResume = (typeof CONTENT_INTERACTION_RESUME)[number];
export type ContentLineId = Brand<string, 'ContentLineId'>;
export type ContentSpeakerId = Brand<string, 'ContentSpeakerId'>;
export type ContentChoiceSetId = Brand<string, 'ContentChoiceSetId'>;
export type ContentSelectionId = Brand<string, 'ContentSelectionId'>;
export type ContentVariantId = Brand<string, 'ContentVariantId'>;
export type ContentPresentationPhaseId = Brand<string, 'ContentPresentationPhaseId'>;
export type ContentSpreadId = Brand<string, 'ContentSpreadId'>;
export type ContentContinuityId = Brand<string, 'ContentContinuityId'>;
export type ContentInteractionWindowId = Brand<string, 'ContentInteractionWindowId'>;
export type ContentHistoryEntryId = Brand<string, 'ContentHistoryEntryId'>;

export type ContentFactCondition =
  | { readonly kind: 'fact_absent'; readonly factId: FactId }
  | { readonly kind: 'fact_present'; readonly factId: FactId }
  | { readonly kind: 'fact_equals'; readonly factId: FactId; readonly value: JsonValue };

export interface ContentVariantSelection {
  readonly value: JsonValue;
  readonly variantId: ContentVariantId;
}

export interface ContentVariantSelector {
  readonly factId: FactId;
  readonly source: 'confirmed_fact' | 'player_knowledge';
  readonly required: boolean;
  readonly selections: readonly ContentVariantSelection[];
}

export interface ContentPresentationPhase {
  readonly phaseId: ContentPresentationPhaseId;
  readonly spreadId: ContentSpreadId;
  readonly sceneId: SceneId;
  readonly conditions: readonly ContentFactCondition[];
  readonly lineIds: readonly ContentLineId[];
  readonly choiceSetIds: readonly ContentChoiceSetId[];
  readonly variantIds: readonly ContentVariantId[];
  readonly variantSelectors: readonly ContentVariantSelector[];
  readonly interactionWindow: ContentInteractionWindow;
  readonly page: {
    readonly continuityId: ContentContinuityId;
    readonly transition: ContentPageTransition;
    readonly template: ContentPageTemplate;
    readonly progressLabel: string | null;
    readonly media: {
      readonly assetId: AssetId | null;
      readonly aspectRatio: ContentMediaAspectRatio;
      readonly altText: string;
    } | null;
    readonly objective: {
      readonly label: string;
      readonly summary: string;
    } | null;
    readonly character: {
      readonly speakerId: ContentSpeakerId;
      readonly surfaceIdentity: string;
      readonly presenceText: string;
      readonly observableReaction: string;
      readonly relationshipText: string;
      readonly knownItems: readonly string[];
      readonly knowledgeBoundary: string | null;
    } | null;
  };
}

export interface ContentInteractionWindow {
  readonly windowId: ContentInteractionWindowId;
  readonly modes: readonly ContentInteractionMode[];
  readonly audibleSpeakerIds: readonly ContentSpeakerId[];
  readonly candidateIds: readonly InteractionCandidateId[];
  readonly fallbackCandidateId: InteractionCandidateId | null;
  readonly suggestedCandidateIds: readonly InteractionCandidateId[];
  readonly participation: ContentInteractionParticipation;
  readonly resume: ContentInteractionResume;
  readonly maxAiResponses: number;
  readonly freeText: boolean;
  readonly idle: null | {
    readonly delayMs: number;
    readonly candidateId: InteractionCandidateId | null;
    readonly fallbackText: string;
    readonly observableReaction: string;
  };
}

export interface ContentPresentationManifest {
  readonly schemaVersion: typeof CONTENT_PRESENTATION_SCHEMA_VERSION;
  readonly phases: readonly ContentPresentationPhase[];
}

export interface ContentPlayerRoleDisplay {
  readonly roleId: RoleId;
  readonly label: string;
}

export interface ContentPlayerDutyDisplay {
  readonly dutyId: DutyId;
  readonly label: string;
  readonly summary: string;
}

export interface ContentMatterDisplay {
  readonly matterId: MatterId;
  readonly label: string;
  readonly summary: string;
}

export interface ContentHistoryEntry {
  readonly historyEntryId: ContentHistoryEntryId;
  readonly title: string;
  readonly recordedText: string;
  readonly playerMarginText: string;
  readonly unlockedByFactId: FactId;
}

export interface ContentRecapLineSelection {
  readonly value: JsonValue;
  readonly lineIds: readonly ContentLineId[];
}

export interface ContentRecapLineSelector {
  readonly factId: FactId;
  readonly source: 'player_knowledge';
  readonly absentLineIds: readonly ContentLineId[];
  readonly selections: readonly ContentRecapLineSelection[];
}

export interface ContentPlayerContext {
  readonly chapterSummary: {
    readonly title: string;
    readonly subtitle: string;
    readonly premise: string;
    readonly startLabel: string;
  };
  readonly roleDisplays: readonly ContentPlayerRoleDisplay[];
  readonly dutyDisplays: readonly ContentPlayerDutyDisplay[];
  readonly matterDisplays: readonly ContentMatterDisplay[];
  readonly historyEntries: readonly ContentHistoryEntry[];
  readonly recap: {
    readonly sceneId: SceneId;
    readonly availableWhenFactId: FactId;
    readonly leadingLineIds: readonly ContentLineId[];
    readonly selectors: readonly ContentRecapLineSelector[];
    readonly trailingLineIds: readonly ContentLineId[];
  };
}

export interface ContentSpeaker {
  readonly speakerId: ContentSpeakerId;
  readonly displayName: string;
  readonly aiPersona: string;
  readonly speechStyle: string;
}

export interface ContentAiFactSelection {
  readonly value: JsonValue;
  readonly statement: string;
}

export type ContentAiFactDisplay =
  | {
      readonly factId: FactId;
      readonly kind: 'selection';
      readonly selections: readonly ContentAiFactSelection[];
    }
  | {
      readonly factId: FactId;
      readonly kind: 'player_text';
      readonly prefix: string;
    };

export interface ContentAiMemoryDisplay {
  readonly semanticId: MemorySemanticId;
  readonly summary: string;
}

export interface ContentAiEvaluationDisplay {
  readonly levelId: EvaluationLevelId;
  readonly summary: string;
}

export interface ContentAiContext {
  readonly factDisplays: readonly ContentAiFactDisplay[];
  readonly memoryDisplays: readonly ContentAiMemoryDisplay[];
  readonly evaluationDisplays: readonly ContentAiEvaluationDisplay[];
}

export interface ContentLine {
  readonly lineId: ContentLineId;
  readonly kind: ContentLineKind;
  readonly speakerId: ContentSpeakerId | null;
  readonly text: string;
}

export interface ContentChoiceOption {
  readonly candidateId: InteractionCandidateId;
  readonly actionId: ActionId;
  readonly kind: ContentOptionKind;
  readonly selectionId: ContentSelectionId | null;
  readonly label: string;
  readonly summary: string | null;
  readonly lineIds: readonly ContentLineId[];
}

export interface ContentChoiceSet {
  readonly choiceSetId: ContentChoiceSetId;
  readonly sceneId: SceneId;
  readonly options: readonly ContentChoiceOption[];
}

export interface ContentVariant {
  readonly variantId: ContentVariantId;
  readonly sceneId: SceneId;
  readonly label: string;
  readonly lineIds: readonly ContentLineId[];
}

export interface ContentScene {
  readonly sceneId: SceneId;
  readonly actId: ActId;
  readonly title: string;
  readonly lineIds: readonly ContentLineId[];
  readonly choiceSetIds: readonly ContentChoiceSetId[];
  readonly variantIds: readonly ContentVariantId[];
}

export interface ChapterContentBundle {
  readonly schemaVersion: typeof CONTENT_BUNDLE_SCHEMA_VERSION;
  readonly contentVersion: string;
  readonly chapterId: ChapterId;
  readonly entrySceneId: SceneId;
  readonly speakers: readonly ContentSpeaker[];
  readonly lines: readonly ContentLine[];
  readonly scenes: readonly ContentScene[];
  readonly choiceSets: readonly ContentChoiceSet[];
  readonly variants: readonly ContentVariant[];
  readonly presentation: ContentPresentationManifest;
  readonly playerContext: ContentPlayerContext;
  readonly aiContext: ContentAiContext;
}
