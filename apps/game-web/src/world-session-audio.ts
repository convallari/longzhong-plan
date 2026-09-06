import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
  campaignMusicForView,
  planCampaignActEntryAudio,
  planCampaignAudioTransition,
  planCampaignFeedbackAudio,
  type AudioSettingsStorage,
  type CampaignAudioCue,
  type CampaignAudioFeedbackView,
  type CampaignAudioSettings,
  type CampaignAudioTransitionView,
} from './audio';

export interface WorldSessionAudioRuntime {
  readonly audioPort: BrowserCampaignAudioPort;
  readonly audioSettingsStore: CampaignAudioSettingsStore;
}

type WorldSessionAudioView = CampaignAudioTransitionView &
  CampaignAudioFeedbackView & { readonly revision?: number };

function resilientAudioStorage(target: Window): AudioSettingsStorage {
  const sessionFallback = new Map<string, string>();
  return {
    getItem(key) {
      try {
        return target.localStorage.getItem(key);
      } catch {
        return sessionFallback.get(key) ?? null;
      }
    },
    setItem(key, value) {
      try {
        target.localStorage.setItem(key, value);
      } catch {
        sessionFallback.set(key, value);
      }
    },
  };
}

export function create(target: Window): WorldSessionAudioRuntime {
  const audioSettingsStore = new CampaignAudioSettingsStore(resilientAudioStorage(target));
  return {
    audioSettingsStore,
    audioPort: new BrowserCampaignAudioPort({ settings: () => audioSettingsStore.read() }),
  };
}

function play(runtime: WorldSessionAudioRuntime, cue: CampaignAudioCue, variation = 0): void {
  void runtime.audioPort.playCue(cue, variation);
}

export function unlock(runtime: WorldSessionAudioRuntime): void {
  void runtime.audioPort.unlock();
}

export function stop(runtime: WorldSessionAudioRuntime): void {
  runtime.audioPort.stopAll();
}

export function stopEffects(runtime: WorldSessionAudioRuntime): void {
  runtime.audioPort.stopEffects();
}

export function playCue(
  runtime: WorldSessionAudioRuntime,
  cue: CampaignAudioCue,
  variation = 0,
): void {
  play(runtime, cue, variation);
}

export function playUpdate(
  runtime: WorldSessionAudioRuntime,
  previous: WorldSessionAudioView | null,
  next: WorldSessionAudioView | null,
): readonly CampaignAudioCue[] {
  void runtime.audioPort.setMusicCue(campaignMusicForView(next));
  const planned = [...planCampaignAudioTransition(previous, next)];
  for (const cue of planCampaignFeedbackAudio(previous, next)) {
    if (planned.length >= 2) break;
    if (!planned.includes(cue)) planned.push(cue);
  }
  for (const cue of planned) play(runtime, cue, next?.revision ?? 0);
  return planned;
}

export function playActEntry(runtime: WorldSessionAudioRuntime, actId: string): void {
  for (const cue of planCampaignActEntryAudio(actId)) play(runtime, cue);
}

export function playFallback(
  runtime: WorldSessionAudioRuntime,
  planned: readonly CampaignAudioCue[],
  fallback: CampaignAudioCue,
): void {
  if (planned.length === 0) play(runtime, fallback);
}

export function setMuted(runtime: WorldSessionAudioRuntime, muted: boolean): CampaignAudioSettings {
  const settings = runtime.audioSettingsStore.setMuted(muted);
  if (muted) runtime.audioPort.stopAll();
  else {
    void runtime.audioPort.resumeMusic();
    play(runtime, 'uiConfirm');
  }
  return settings;
}

export function setEffectsVolume(
  runtime: WorldSessionAudioRuntime,
  effectsVolume: number,
): CampaignAudioSettings {
  const settings = runtime.audioSettingsStore.setEffectsVolume(effectsVolume);
  play(runtime, 'uiConfirm');
  return settings;
}

export function setMusicVolume(
  runtime: WorldSessionAudioRuntime,
  musicVolume: number,
): CampaignAudioSettings {
  const settings = runtime.audioSettingsStore.setMusicVolume(musicVolume);
  runtime.audioPort.refreshMusicVolume();
  return settings;
}

// Backward-compatible names used by the world-session controller.
export const createWorldSessionAudio = create;
export const unlockWorldSessionAudio = unlock;
export const stopWorldSessionAudio = stop;
export const playWorldSessionAudioCue = playCue;
export const setWorldSessionAudioMuted = setMuted;
export const setWorldSessionEffectsVolume = setEffectsVolume;
export const playWorldSessionAudioUpdate = playUpdate;
