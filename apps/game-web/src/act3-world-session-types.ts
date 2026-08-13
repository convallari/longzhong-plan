import type { SaveSlotId } from '@longzhong/contracts';
import type { Act3WorldRuntimeView, Act3WorldSaveSlotSummary } from '@longzhong/game-runtime';

export type Act3WorldSessionPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export type Act3WorldDirectorySlot =
  | ({ readonly kind: 'world-v6' } & Act3WorldSaveSlotSummary)
  | {
      readonly kind: 'legacy';
      readonly slotId: SaveSlotId;
    };

export interface Act3WorldSessionSnapshot {
  readonly phase: Act3WorldSessionPhase;
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly view: Act3WorldRuntimeView | null;
  readonly busy: boolean;
  readonly busyStage: 'arbitrating' | 'reacting' | 'advancing' | null;
  /** Beats at and after fromIndex stay concealed until their own presentation pause elapses. */
  readonly concealedBeats: { readonly eventId: string; readonly fromIndex: number } | null;
  readonly message: string | null;
  readonly aiMode: 'live' | 'disabled';
}

export const INITIAL_ACT3_WORLD_SESSION_SNAPSHOT: Act3WorldSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  busyStage: null,
  concealedBeats: null,
  message: null,
  aiMode: 'disabled',
};
