import type {
  ActionId,
  ActId,
  AssetId,
  ChapterId,
  DutyId,
  FactId,
  JsonValue,
  RoleId,
  SceneId,
} from '@longzhong/contracts';

type Brand<T, Name extends string> = T & { readonly __brand: Name };

export const CONTENT_BUNDLE_SCHEMA_VERSION = 2 as const;
export const CONTENT_PRESENTATION_SCHEMA_VERSION = 2 as const;
export const CONTENT_LINE_KINDS = ['dialogue', 'narration', 'system', 'thought'] as const;
export const CONTENT_OPTION_KINDS = ['action', 'intent', 'material', 'procedure'] as const;
export const CONTENT_PAGE_TEMPLATES = ['opening', 'narrative', 'dialogue', 'report'] as const;
export const CONTENT_MEDIA_ASPECT_RATIOS = ['wide-10-3', 'portrait-2-3', 'inset-16-9'] as const;

export type ContentLineKind = (typeof CONTENT_LINE_KINDS)[number];
export type ContentOptionKind = (typeof CONTENT_OPTION_KINDS)[number];
export type ContentPageTemplate = (typeof CONTENT_PAGE_TEMPLATES)[number];
export type ContentMediaAspectRatio = (typeof CONTENT_MEDIA_ASPECT_RATIOS)[number];
export type ContentLineId = Brand<string, 'ContentLineId'>;
export type ContentSpeakerId = Brand<string, 'ContentSpeakerId'>;
export type ContentChoiceSetId = Brand<string, 'ContentChoiceSetId'>;
export type ContentSelectionId = Brand<string, 'ContentSelectionId'>;
export type ContentVariantId = Brand<string, 'ContentVariantId'>;
export type ContentPresentationPhaseId = Brand<string, 'ContentPresentationPhaseId'>;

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
  readonly sceneId: SceneId;
  readonly conditions: readonly ContentFactCondition[];
  readonly lineIds: readonly ContentLineId[];
  readonly choiceSetIds: readonly ContentChoiceSetId[];
  readonly variantIds: readonly ContentVariantId[];
  readonly variantSelectors: readonly ContentVariantSelector[];
  readonly page: {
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
      readonly relationshipText: string;
      readonly knownItems: readonly string[];
      readonly knowledgeBoundary: string | null;
    } | null;
  };
}

export interface ContentPresentationManifest {
  readonly schemaVersion: typeof CONTENT_PRESENTATION_SCHEMA_VERSION;
  readonly freeTextSceneIds: readonly SceneId[];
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
  readonly roleDisplays: readonly ContentPlayerRoleDisplay[];
  readonly dutyDisplays: readonly ContentPlayerDutyDisplay[];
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
}

export interface ContentLine {
  readonly lineId: ContentLineId;
  readonly kind: ContentLineKind;
  readonly speakerId: ContentSpeakerId | null;
  readonly text: string;
}

export interface ContentChoiceOption {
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
}
