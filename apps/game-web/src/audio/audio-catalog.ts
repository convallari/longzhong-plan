export type CampaignAudioUsage =
  | 'music'
  | 'ui-confirm'
  | 'ui-secondary'
  | 'ui-status'
  | 'ui-book'
  | 'record'
  | 'growth'
  | 'ambience'
  | 'command'
  | 'intel'
  | 'character-record'
  | 'achievement'
  | 'judgment'
  | 'scene-transition'
  | 'narrative-foley';

export interface CampaignAudioAsset {
  readonly id: string;
  readonly fileName: string;
  readonly usage: CampaignAudioUsage;
  readonly volume: number;
  readonly cooldownMs: number;
  readonly loop: boolean;
  readonly fallback: 'silent';
}

function asset(
  id: string,
  fileName: string,
  usage: CampaignAudioUsage,
  volume: number,
  cooldownMs: number,
  loop = false,
): CampaignAudioAsset {
  return { id, fileName, usage, volume, cooldownMs, loop, fallback: 'silent' };
}

/**
 * Curated runtime registry. Delivery originals stay in materials; only a
 * semantically approved, level-balanced subset is shipped to players.
 */
export const CAMPAIGN_AUDIO_CATALOG = [
  asset('audio.music.cover.v1', 'music-cover-scroll.wav', 'music', 0.68, 0, true),
  asset('audio.music.act1.v1', 'music-act1-watchful.wav', 'music', 0.68, 0, true),
  asset('audio.music.act2.v1', 'music-act2-farewell.wav', 'music', 0.7, 0, true),
  asset('audio.music.act3.v1', 'music-act3-seeking.wav', 'music', 0.66, 0, true),
  asset('audio.music.act4.v1', 'music-act4-cottage.wav', 'music', 0.66, 0, true),
  asset('audio.music.act5.v1', 'music-act5-command.wav', 'music', 0.7, 0, true),
  asset('audio.music.act6.v1', 'music-act6-bowang.wav', 'music', 0.72, 0, true),
  asset('audio.music.epilogue.v1', 'music-epilogue-ink.wav', 'music', 0.64, 0, true),
  asset('audio.ui.click.soft.v1', 'ui-click-soft.wav', 'ui-confirm', 0.9, 100),
  asset('audio.ui.click.wood.v1', 'ui-click-wood.wav', 'ui-secondary', 1, 100),
  asset('audio.ui.error.soft.v1', 'ui-error-soft.wav', 'ui-status', 0.58, 450),
  asset('audio.ui.recovered.v1', 'ui-recovered.wav', 'ui-status', 0.52, 650),
  asset('audio.ui.pause.v1', 'ui-pause.wav', 'ui-status', 0.45, 500),
  asset('audio.ui.resume.v1', 'ui-resume.wav', 'ui-status', 0.48, 500),
  asset('audio.ui.paper-tab.v1', 'ui-paper-tab.wav', 'ui-secondary', 0.62, 140),
  asset('audio.ui.modal-open.v1', 'ui-modal-open.wav', 'ui-secondary', 0.58, 280),
  asset('audio.ui.cancel.soft.v1', 'ui-cancel-soft.wav', 'ui-secondary', 0.52, 220),
  asset('audio.ui.action-start.v1', 'ui-action-start.wav', 'ui-status', 0.58, 260),
  asset('audio.ui.record-select.v1', 'ui-record-select.wav', 'record', 0.62, 420),
  asset('audio.command.confirmed.v1', 'command-confirmed.wav', 'command', 0.55, 1_200),
  asset('audio.book.page.light.v1', 'book-page-light.wav', 'ui-book', 0.55, 280),
  asset('audio.book.open.v1', 'book-open.wav', 'ui-book', 0.7, 600),
  asset('audio.record.brush.v1', 'record-brush.wav', 'record', 0.85, 500),
  asset('audio.record.seal.v1', 'record-seal.wav', 'record', 0.7, 900),
  asset('audio.record.load.v1', 'record-load.wav', 'record', 0.62, 900),
  asset('audio.record.delete.v1', 'record-delete.wav', 'record', 0.56, 900),
  asset('audio.response.complete.v1', 'response-complete.wav', 'ui-status', 0.48, 450),
  asset('audio.growth.advance.v1', 'growth-advance.wav', 'growth', 0.58, 800),
  asset('audio.growth.cost.v1', 'growth-cost.wav', 'growth', 0.52, 800),
  asset('audio.journal.unlock.v1', 'journal-unlock.wav', 'growth', 0.6, 900),
  asset('audio.intel.received.v1', 'intel-received.wav', 'intel', 0.45, 1_200),
  asset('audio.character.open.jade.v1', 'character-open-jade.wav', 'character-record', 0.6, 700),
  asset('audio.achievement.unlock.v1', 'achievement-unlock.wav', 'achievement', 0.9, 1_500),
  asset('audio.judgment.favorable.v1', 'judgment-favorable.wav', 'judgment', 0.55, 900),
  asset('audio.judgment.unfavorable.v1', 'judgment-unfavorable.wav', 'judgment', 0.45, 900),
  asset('audio.transition.wind.v1', 'transition-wind.wav', 'scene-transition', 0.6, 1_200),
  asset(
    'audio.transition.important.v1',
    'transition-important.wav',
    'scene-transition',
    0.5,
    1_800,
  ),
  asset('audio.choice.tension.1.v1', 'tension-choice-1.wav', 'scene-transition', 0.42, 1_400),
  asset('audio.choice.tension.2.v1', 'tension-choice-2.wav', 'scene-transition', 0.38, 1_400),
  asset(
    'audio.transition.act1-to-act2.v1',
    'transition-act1-to-act2.wav',
    'scene-transition',
    0.56,
    5_000,
  ),
  asset(
    'audio.transition.act2-to-act3.v1',
    'transition-act2-to-act3.wav',
    'scene-transition',
    0.54,
    5_000,
  ),
  asset(
    'audio.transition.act3-to-act4.v1',
    'transition-act3-to-act4.wav',
    'scene-transition',
    0.52,
    5_000,
  ),
  asset(
    'audio.transition.act4-to-act5.v1',
    'transition-act4-to-act5.wav',
    'scene-transition',
    0.56,
    5_000,
  ),
  asset(
    'audio.transition.act5-to-act6.v1',
    'transition-act5-to-act6.wav',
    'scene-transition',
    0.6,
    5_000,
  ),
  asset('audio.scene.curtain-wind.v1', 'scene-curtain-wind.wav', 'ambience', 0.42, 1_600),
  asset('audio.ambience.mountain-camp.v1', 'ambience-mountain-camp.wav', 'ambience', 0.48, 2_000),
  asset('audio.ambience.night-camp.1.v1', 'ambience-night-camp-1.wav', 'ambience', 0.4, 2_000),
  asset('audio.ambience.night-camp.2.v1', 'ambience-night-camp-2.wav', 'ambience', 0.42, 2_000),
  asset('audio.ambience.cottage.v1', 'ambience-cottage.wav', 'ambience', 0.34, 2_000),
  asset('audio.ambience.xinye-camp.v1', 'ambience-xinye-camp.wav', 'ambience', 0.4, 4_000),
  asset('audio.ambience.departure-road.v1', 'ambience-departure-road.wav', 'ambience', 0.42, 4_000),
  asset(
    'audio.ambience.xinye-residence.v1',
    'ambience-xinye-residence.wav',
    'ambience',
    0.38,
    4_000,
  ),
  asset('audio.ambience.cottage-road.v1', 'ambience-cottage-road.wav', 'ambience', 0.4, 4_000),
  asset('audio.ambience.command-tent.v1', 'ambience-command-tent.wav', 'ambience', 0.42, 4_000),
  asset('audio.narrative.footstep.1.v1', 'narrative-footstep-1.wav', 'narrative-foley', 0.75, 900),
  asset('audio.narrative.hoof.1.v1', 'narrative-hoof-1.wav', 'narrative-foley', 0.75, 900),
  asset('audio.narrative.hoof.4.v1', 'narrative-hoof-4.wav', 'narrative-foley', 0.8, 900),
  asset('audio.narrative.ranged.1.v1', 'narrative-ranged-1.wav', 'narrative-foley', 0.45, 900),
  asset('audio.narrative.thrust.2.v1', 'narrative-thrust-2.wav', 'narrative-foley', 0.45, 900),
  asset(
    'audio.narrative.impact.standard.2.v1',
    'narrative-impact-standard-2.wav',
    'narrative-foley',
    0.42,
    900,
  ),
  asset('audio.narrative.progress.1.v1', 'narrative-progress-1.wav', 'narrative-foley', 0.5, 1_200),
  asset(
    'audio.narrative.wake-rustle.v1',
    'narrative-wake-rustle.wav',
    'narrative-foley',
    0.52,
    1_000,
  ),
  asset(
    'audio.narrative.tactical-map.v1',
    'narrative-tactical-map.wav',
    'narrative-foley',
    0.48,
    1_000,
  ),
  asset(
    'audio.narrative.battle-signal.v1',
    'narrative-battle-signal.wav',
    'narrative-foley',
    0.5,
    1_300,
  ),
  asset(
    'audio.narrative.fire-assault.v1',
    'narrative-fire-assault.wav',
    'narrative-foley',
    0.48,
    1_500,
  ),
  asset(
    'audio.narrative.victory-sequence.v1',
    'narrative-victory-sequence.wav',
    'narrative-foley',
    0.5,
    1_500,
  ),
] as const satisfies readonly CampaignAudioAsset[];

export type CampaignAudioId = (typeof CAMPAIGN_AUDIO_CATALOG)[number]['id'];

const assetById = new Map<CampaignAudioId, CampaignAudioAsset>(
  CAMPAIGN_AUDIO_CATALOG.map((entry) => [entry.id, entry]),
);

export function getCampaignAudioAsset(id: CampaignAudioId): CampaignAudioAsset {
  const entry = assetById.get(id);
  if (entry === undefined) throw new Error(`Unknown campaign audio id: ${id}`);
  return entry;
}
