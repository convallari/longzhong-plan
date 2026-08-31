import type { CampaignAudioId } from './audio-catalog.js';

/**
 * Explicit UI and authored-world semantics. Callers select cues from committed
 * state; this layer never infers sound from generated or player-facing text.
 */
export const CAMPAIGN_AUDIO_CUES = {
  musicCover: ['audio.music.cover.v1'],
  musicAct1: ['audio.music.act1.v1'],
  musicAct2: ['audio.music.act2.v1'],
  musicAct3: ['audio.music.act3.v1'],
  musicAct4: ['audio.music.act4.v1'],
  musicAct5: ['audio.music.act5.v1'],
  musicAct6: ['audio.music.act6.v1'],
  musicEpilogue: ['audio.music.epilogue.v1'],
  uiConfirm: ['audio.ui.click.soft.v1'],
  uiSecondary: ['audio.ui.click.wood.v1'],
  uiErrorSoft: ['audio.ui.error.soft.v1'],
  uiRecovered: ['audio.ui.recovered.v1'],
  uiPause: ['audio.ui.pause.v1'],
  uiResume: ['audio.ui.resume.v1'],
  uiPaperTab: ['audio.ui.paper-tab.v1'],
  uiModalOpen: ['audio.ui.modal-open.v1'],
  uiCancelSoft: ['audio.ui.cancel.soft.v1'],
  uiActionStart: ['audio.ui.action-start.v1'],
  recordSelected: ['audio.ui.record-select.v1'],
  commandConfirmed: ['audio.command.confirmed.v1'],
  pageTurn: ['audio.book.page.light.v1'],
  bookOpen: ['audio.book.open.v1'],
  recordCommitted: ['audio.record.brush.v1'],
  recordSealed: ['audio.record.seal.v1'],
  recordLoaded: ['audio.record.load.v1'],
  recordDeleted: ['audio.record.delete.v1'],
  responseComplete: ['audio.response.complete.v1'],
  growthAdvance: ['audio.growth.advance.v1'],
  growthCost: ['audio.growth.cost.v1'],
  journalUnlocked: ['audio.journal.unlock.v1'],
  intelReceived: ['audio.intel.received.v1'],
  characterRecordOpen: ['audio.character.open.jade.v1'],
  achievementUnlocked: ['audio.achievement.unlock.v1'],
  judgmentFavorable: ['audio.judgment.favorable.v1'],
  judgmentUnfavorable: ['audio.judgment.unfavorable.v1'],
  sceneTransitionWind: ['audio.transition.wind.v1'],
  importantSceneTransition: ['audio.transition.important.v1'],
  choiceTension1: ['audio.choice.tension.1.v1'],
  choiceTension2: ['audio.choice.tension.2.v1'],
  transitionAct1ToAct2: ['audio.transition.act1-to-act2.v1'],
  transitionAct2ToAct3: ['audio.transition.act2-to-act3.v1'],
  transitionAct3ToAct4: ['audio.transition.act3-to-act4.v1'],
  transitionAct4ToAct5: ['audio.transition.act4-to-act5.v1'],
  transitionAct5ToAct6: ['audio.transition.act5-to-act6.v1'],
  sceneCurtainWind: ['audio.scene.curtain-wind.v1'],
  ambienceMountainCamp: ['audio.ambience.mountain-camp.v1'],
  ambienceNightCamp1: ['audio.ambience.night-camp.1.v1'],
  ambienceNightCamp2: ['audio.ambience.night-camp.2.v1'],
  ambienceCottage: ['audio.ambience.cottage.v1'],
  ambienceXinyeCamp: ['audio.ambience.xinye-camp.v1'],
  ambienceDepartureRoad: ['audio.ambience.departure-road.v1'],
  ambienceXinyeResidence: ['audio.ambience.xinye-residence.v1'],
  ambienceCottageRoad: ['audio.ambience.cottage-road.v1'],
  ambienceCommandTent: ['audio.ambience.command-tent.v1'],
  narrativeFootstep: ['audio.narrative.footstep.1.v1'],
  narrativeHoof: ['audio.narrative.hoof.1.v1'],
  narrativeLureHoof: ['audio.narrative.hoof.4.v1'],
  narrativeRanged: ['audio.narrative.ranged.1.v1'],
  narrativeThrust: ['audio.narrative.thrust.2.v1'],
  narrativeImpact: ['audio.narrative.impact.standard.2.v1'],
  narrativeProgress: ['audio.narrative.progress.1.v1'],
  narrativeWakeRustle: ['audio.narrative.wake-rustle.v1'],
  narrativeTacticalMap: ['audio.narrative.tactical-map.v1'],
  narrativeBattleSignal: ['audio.narrative.battle-signal.v1'],
  narrativeFireAssault: ['audio.narrative.fire-assault.v1'],
  narrativeVictorySequence: ['audio.narrative.victory-sequence.v1'],
} as const satisfies Record<string, readonly CampaignAudioId[]>;

export type CampaignAudioCue = keyof typeof CAMPAIGN_AUDIO_CUES;

export function resolveCampaignAudioCue(cue: CampaignAudioCue, variation = 0): CampaignAudioId {
  const variants = CAMPAIGN_AUDIO_CUES[cue];
  const safeVariation = Number.isInteger(variation) ? Math.abs(variation) : 0;
  return variants[safeVariation % variants.length] as CampaignAudioId;
}
