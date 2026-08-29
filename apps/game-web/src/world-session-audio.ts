import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
  type AudioSettingsStorage,
  type CampaignAudioCue,
  type CampaignAudioSettings,
} from './audio';

export interface WorldSessionAudioRuntime {
  readonly audioPort: BrowserCampaignAudioPort;
  readonly audioSettingsStore: CampaignAudioSettingsStore;
}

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

export function createWorldSessionAudio(target: Window): WorldSessionAudioRuntime {
  const audioSettingsStore = new CampaignAudioSettingsStore(resilientAudioStorage(target));
  return {
    audioSettingsStore,
    audioPort: new BrowserCampaignAudioPort({ settings: () => audioSettingsStore.read() }),
  };
}

function play(runtime: WorldSessionAudioRuntime, cue: CampaignAudioCue, variation = 0): void {
  void runtime.audioPort.playCue(cue, variation);
}

export function unlockWorldSessionAudio(runtime: WorldSessionAudioRuntime): void {
  void runtime.audioPort.unlock();
}

export function stopWorldSessionAudio(runtime: WorldSessionAudioRuntime): void {
  runtime.audioPort.stopAll();
}

export function playWorldSessionAudioCue(
  runtime: WorldSessionAudioRuntime,
  cue: CampaignAudioCue,
  variation: number,
): void {
  play(runtime, cue, variation);
}

export function setWorldSessionAudioMuted(
  runtime: WorldSessionAudioRuntime,
  muted: boolean,
): CampaignAudioSettings {
  const settings = runtime.audioSettingsStore.setMuted(muted);
  if (muted) runtime.audioPort.stopAll();
  else play(runtime, 'uiConfirm');
  return settings;
}

export function setWorldSessionEffectsVolume(
  runtime: WorldSessionAudioRuntime,
  effectsVolume: number,
): CampaignAudioSettings {
  const settings = runtime.audioSettingsStore.setEffectsVolume(effectsVolume);
  play(runtime, 'uiConfirm');
  return settings;
}
