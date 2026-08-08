import type { ActionId, ActId, SaveSlotId, SceneId } from '@longzhong/contracts';
import type {
  ContentOptionKind,
  ContentLineId,
  ContentLineKind,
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

export interface FirstSliceRuntimeView {
  readonly actId: ActId;
  readonly sceneId: SceneId;
  readonly sceneTitle: string;
  readonly sequence: number;
  readonly roleLabel: string | null;
  readonly activeDuties: readonly FirstSliceRuntimeDuty[];
  readonly recapLines: readonly FirstSliceRuntimeLine[];
  readonly interaction: 'awaiting_choice' | 'complete';
  readonly completion: null | 'ordinary_route_complete' | 'sealed_scroll_complete';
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
