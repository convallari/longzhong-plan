import type { CampaignAudioId } from './audio-catalog.js';

/**
 * Explicit UI/scene semantics. Callers choose a cue from committed UI state;
 * the audio layer never guesses from Chinese display text or local IDs.
 */
export const CAMPAIGN_AUDIO_CUES = {
  uiConfirm: ['audio.ui.click.soft.v1', 'audio.ui.click.wood.v1'],
  majorDecision: [
    'audio.decision.drum.1.v1',
    'audio.decision.drum.2.v1',
    'audio.decision.drum.3.v1',
    'audio.decision.drum.4.v1',
  ],
  pageTurn: ['audio.book.page.v1', 'audio.book.page.heavy.v1'],
  bookOpen: ['audio.book.open.1.v1', 'audio.book.open.2.v1', 'audio.book.open.3.v1'],
  saveCommitted: [
    'audio.save.seal.v1',
    'audio.save.brush.v1',
    'audio.save.brush-seal.short.v1',
    'audio.save.brush-seal.v1',
  ],
  intelReceived: ['audio.intel.received.v1'],
  characterRecordOpen: [
    'audio.character.open.jade-combo.v1',
    'audio.character.open.jade.v1',
    'audio.character.open.1.v1',
    'audio.character.open.2.v1',
    'audio.character.open.3.v1',
    'audio.character.open.4.v1',
  ],
  achievementUnlocked: ['audio.achievement.unlock.v1'],
  judgmentFavorable: ['audio.judgment.favorable.v1'],
  judgmentUnfavorable: ['audio.judgment.unfavorable.v1'],
  sceneTransition: ['audio.transition.sand.v1', 'audio.transition.wind.v1'],
  importantSceneTransition: ['audio.transition.important.1.v1', 'audio.transition.important.2.v1'],
  authoredThunder: [
    'audio.weather.thunder.1.v1',
    'audio.weather.thunder.2.v1',
    'audio.weather.thunder.3.v1',
    'audio.weather.thunder.4.v1',
  ],
  authoredRain: ['audio.weather.rain.1.v1', 'audio.weather.rain.2.v1', 'audio.weather.rain.3.v1'],
} as const satisfies Record<string, readonly CampaignAudioId[]>;

export type CampaignAudioCue = keyof typeof CAMPAIGN_AUDIO_CUES;

export function resolveCampaignAudioCue(cue: CampaignAudioCue, variation = 0): CampaignAudioId {
  const variants = CAMPAIGN_AUDIO_CUES[cue];
  const safeVariation = Number.isInteger(variation) ? Math.abs(variation) : 0;
  return variants[safeVariation % variants.length] as CampaignAudioId;
}
