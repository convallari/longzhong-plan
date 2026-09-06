import type {
  CampaignWorldRuntimeView,
  CampaignWorldSaveSlotSummary,
} from '@longzhong/game-runtime';
import type { SaveSlotId } from '@longzhong/contracts';
import type { CampaignAudioSettings } from './audio';
import type { WorldResponseDiagnostic } from './world-error-message';

export type { WorldResponseDiagnostic } from './world-error-message';

export type Act3WorldSessionPhase = 'booting' | 'blocked' | 'directory' | 'playing';
export const LIVE_AI_REQUIRED_MESSAGE =
  '眼下人物无法回应，因此暂不能开始或续写亲历。本书不会用预先写好的对白冒充现场。';

export type Act3WorldDirectorySlot = {
  readonly kind: 'world-v8';
} & CampaignWorldSaveSlotSummary;

export type Act3WorldDeleteTarget = Pick<Act3WorldDirectorySlot, 'kind' | 'slotId'>;

export interface Act3WorldSessionSnapshot {
  readonly phase: Act3WorldSessionPhase;
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly activeSlotId: SaveSlotId | null;
  readonly view: CampaignWorldRuntimeView | null;
  readonly busy: boolean;
  readonly busyStage: 'arbitrating' | 'reacting' | 'advancing' | 'autonomous' | 'minigame' | null;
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
  activeSlotId: null,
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

export function act3WorldDirectoryState(
  slots: readonly Act3WorldDirectorySlot[],
): Partial<Act3WorldSessionSnapshot> {
  return { phase: 'directory', slots, activeSlotId: null, view: null, busy: false, message: null };
}
