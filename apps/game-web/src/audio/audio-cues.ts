import type { CampaignAudioId } from './audio-catalog.js';

/**
 * Explicit UI and authored-world semantics. Callers select cues from committed
 * state; this layer never infers sound from generated or player-facing text.
 */
export const CAMPAIGN_AUDIO_CUES = {
  uiConfirm: ['audio.ui.click.soft.v1'],
  uiSecondary: ['audio.ui.click.wood.v1'],
  commandConfirmed: ['audio.command.confirmed.v1'],
  pageTurn: ['audio.book.page.heavy.v1'],
  bookOpen: ['audio.book.open.v1'],
  recordCommitted: ['audio.record.brush.v1'],
  recordSealed: ['audio.record.seal.v1'],
  intelReceived: ['audio.intel.received.v1'],
  characterRecordOpen: ['audio.character.open.jade.v1'],
  achievementUnlocked: ['audio.achievement.unlock.v1'],
  judgmentFavorable: ['audio.judgment.favorable.v1'],
  judgmentUnfavorable: ['audio.judgment.unfavorable.v1'],
  sceneTransitionWind: ['audio.transition.wind.v1'],
  importantSceneTransition: ['audio.transition.important.v1'],
  narrativeFootstep: ['audio.narrative.footstep.1.v1'],
  narrativeHoof: ['audio.narrative.hoof.1.v1'],
  narrativeLureHoof: ['audio.narrative.hoof.4.v1'],
  narrativeRanged: ['audio.narrative.ranged.1.v1'],
  narrativeThrust: ['audio.narrative.thrust.2.v1'],
  narrativeImpact: ['audio.narrative.impact.standard.2.v1'],
  narrativeProgress: ['audio.narrative.progress.1.v1'],
} as const satisfies Record<string, readonly CampaignAudioId[]>;

export type CampaignAudioCue = keyof typeof CAMPAIGN_AUDIO_CUES;

export function resolveCampaignAudioCue(cue: CampaignAudioCue, variation = 0): CampaignAudioId {
  const variants = CAMPAIGN_AUDIO_CUES[cue];
  const safeVariation = Number.isInteger(variation) ? Math.abs(variation) : 0;
  return variants[safeVariation % variants.length] as CampaignAudioId;
}
