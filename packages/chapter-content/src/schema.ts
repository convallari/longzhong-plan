import type { ActionId, ActId, ChapterId, SceneId } from '@longzhong/contracts';

type Brand<T, Name extends string> = T & { readonly __brand: Name };

export const CONTENT_BUNDLE_SCHEMA_VERSION = 1 as const;
export const CONTENT_LINE_KINDS = ['dialogue', 'narration', 'system', 'thought'] as const;
export const CONTENT_OPTION_KINDS = ['action', 'intent', 'material', 'procedure'] as const;

export type ContentLineKind = (typeof CONTENT_LINE_KINDS)[number];
export type ContentOptionKind = (typeof CONTENT_OPTION_KINDS)[number];
export type ContentLineId = Brand<string, 'ContentLineId'>;
export type ContentSpeakerId = Brand<string, 'ContentSpeakerId'>;
export type ContentChoiceSetId = Brand<string, 'ContentChoiceSetId'>;
export type ContentSelectionId = Brand<string, 'ContentSelectionId'>;
export type ContentVariantId = Brand<string, 'ContentVariantId'>;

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
}
