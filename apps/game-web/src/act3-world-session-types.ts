import type { SaveSlotId } from '@longzhong/contracts';
import type {
  CampaignWorldRuntimeView,
  CampaignWorldSaveSlotSummary,
} from '@longzhong/game-runtime';
import type { CampaignAudioSettings } from './audio';
import type { WorldResponseDiagnostic } from './world-error-message';

export type { WorldResponseDiagnostic } from './world-error-message';

export type Act3WorldSessionPhase = 'booting' | 'blocked' | 'directory' | 'playing';
export const LIVE_AI_REQUIRED_MESSAGE =
  '六幕战役的人物互动与幕记必须连接真实 AI 网关。当前不会用模板剧情代替，也不会创建或载入世界记录。';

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
  readonly lastAiDiagnostic: WorldResponseDiagnostic | null;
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
