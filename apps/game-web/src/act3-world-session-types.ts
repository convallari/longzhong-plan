import type { SaveSlotId } from '@longzhong/contracts';
import type {
  CampaignWorldRuntimeView,
  CampaignWorldSaveSlotSummary,
} from '@longzhong/game-runtime';
import type { CampaignAudioSettings } from './audio';
import type { AiGatewayDiagnostic } from './ai/http-world-ai-port';

export type Act3WorldSessionPhase = 'booting' | 'blocked' | 'directory' | 'playing';

export type Act3WorldDirectorySlot =
  | ({ readonly kind: 'world-v7' } & CampaignWorldSaveSlotSummary)
  | {
      readonly kind: 'old-world';
      readonly slotId: SaveSlotId;
    }
  | {
      readonly kind: 'legacy';
      readonly slotId: SaveSlotId;
    };

export type Act3WorldDeleteTarget = Pick<Act3WorldDirectorySlot, 'kind' | 'slotId'>;

export interface Act3WorldSessionSnapshot {
  readonly phase: Act3WorldSessionPhase;
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly view: CampaignWorldRuntimeView | null;
  readonly busy: boolean;
  readonly busyStage: 'arbitrating' | 'reacting' | 'advancing' | 'autonomous' | null;
  /** Beats at and after fromIndex stay concealed until their own presentation pause elapses. */
  readonly concealedBeats: { readonly eventId: string; readonly fromIndex: number } | null;
  readonly message: string | null;
  readonly lastAiDiagnostic: AiGatewayDiagnostic | null;
  readonly aiMode: 'live' | 'disabled';
  readonly debugEnabled: boolean;
  readonly audioSettings: CampaignAudioSettings;
}

export const INITIAL_ACT3_WORLD_SESSION_SNAPSHOT: Act3WorldSessionSnapshot = {
  phase: 'booting',
  slots: [],
  view: null,
  busy: false,
  busyStage: null,
  concealedBeats: null,
  message: null,
  lastAiDiagnostic: null,
  aiMode: 'disabled',
  debugEnabled: false,
  audioSettings: { enabled: true, effectsVolume: 0.7, muted: false },
};
