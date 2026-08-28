import type { CampaignAudioCue, CampaignAudioSettings } from './audio';
import type { GameWebResources } from './bootstrap';

function play(resources: GameWebResources | null, cue: CampaignAudioCue, variation = 0): void {
  const port = resources?.audioPort;
  if (port === undefined) return;
  void port.playCue(cue, variation);
}

export function unlockWorldSessionAudio(resources: GameWebResources | null): void {
  if (resources === null) return;
  void resources.audioPort.unlock();
}

export function stopWorldSessionAudio(resources: GameWebResources | null): void {
  resources?.audioPort.stopAll();
}

export function playWorldSessionAudioCue(
  resources: GameWebResources | null,
  cue: CampaignAudioCue,
  variation: number,
): void {
  play(resources, cue, variation);
}

export function setWorldSessionAudioMuted(
  resources: GameWebResources | null,
  muted: boolean,
): CampaignAudioSettings | null {
  if (resources === null) return null;
  const settings = resources.audioSettingsStore.setMuted(muted);
  if (muted) resources.audioPort.stopAll();
  else play(resources, 'uiConfirm');
  return settings;
}

export function setWorldSessionEffectsVolume(
  resources: GameWebResources | null,
  effectsVolume: number,
): CampaignAudioSettings | null {
  if (resources === null) return null;
  play(resources, 'uiConfirm');
  return resources.audioSettingsStore.setEffectsVolume(effectsVolume);
}
