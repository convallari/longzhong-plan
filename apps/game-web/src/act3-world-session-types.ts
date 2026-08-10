import type { SaveSlotId } from '@longzhong/contracts';
import type {
  Act3WorldRuntimeView,
  Act3WorldSaveSlotSummary,
  FirstSliceSaveSlotSummary,
} from '@longzhong/game-runtime';

export type Act3WorldSessionPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export type Act3WorldDirectorySlot =
  | ({ readonly kind: 'world-v3' } & Act3WorldSaveSlotSummary)
  | {
      readonly kind: 'legacy';
      readonly slotId: SaveSlotId;
      readonly legacyStatus: FirstSliceSaveSlotSummary['status'];
    };

export interface Act3WorldSessionSnapshot {
  readonly phase: Act3WorldSessionPhase;
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly view: Act3WorldRuntimeView | null;
  readonly busy: boolean;
  readonly message: string | null;
  readonly aiMode: 'live' | 'mock' | 'disabled';
}

export const INITIAL_ACT3_WORLD_SESSION_SNAPSHOT: Act3WorldSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  message: null,
  aiMode: 'disabled',
};
