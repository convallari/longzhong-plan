import type { FirstSliceRuntimeView, FirstSliceSaveSlotSummary } from '@longzhong/game-runtime';

export type GameWebPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export type GameWebAiInteraction =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'ambient';
      readonly speakerName: string | null;
      readonly text: string;
      readonly observableReaction: string;
      readonly transitionText: string | null;
    }
  | { readonly kind: 'classifying'; readonly statusText: string }
  | { readonly kind: 'candidate'; readonly confirmationText: string }
  | { readonly kind: 'saving'; readonly confirmationText: string }
  | { readonly kind: 'expressing'; readonly speakerName: string; readonly statusText: string }
  | {
      readonly kind: 'complete';
      readonly speakerName: string;
      readonly text: string;
      readonly observableReaction: string;
      readonly transitionText: string | null;
    }
  | { readonly kind: 'classification_failed'; readonly message: string };

export interface GameWebTranscriptEntry {
  readonly entryId: string;
  readonly continuityId: string;
  readonly kind: 'dialogue' | 'narration';
  readonly speakerName: string | null;
  readonly text: string;
}

export interface GameWebSessionSnapshot {
  readonly phase: GameWebPhase;
  readonly slots: readonly FirstSliceSaveSlotSummary[];
  readonly view: FirstSliceRuntimeView | null;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
  readonly aiCapability: 'available' | 'disabled';
  readonly aiMode: 'live' | 'mock' | 'disabled';
  readonly aiInteraction: GameWebAiInteraction;
  readonly transcript: readonly GameWebTranscriptEntry[];
}

export const INITIAL_SESSION_SNAPSHOT: GameWebSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  message: null,
  retryAvailable: false,
  aiCapability: 'disabled',
  aiMode: 'disabled',
  aiInteraction: { kind: 'idle' },
  transcript: [],
};
