export type CampaignAudioUsage =
  | 'ui-confirm'
  | 'ui-secondary'
  | 'ui-book'
  | 'record'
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
): CampaignAudioAsset {
  return { id, fileName, usage, volume, cooldownMs, loop: false, fallback: 'silent' };
}

/**
 * Curated runtime registry. Delivery originals stay in materials; only a
 * semantically approved, level-balanced subset is shipped to players.
 */
export const CAMPAIGN_AUDIO_CATALOG = [
  asset('audio.ui.click.soft.v1', 'ui-click-soft.wav', 'ui-confirm', 0.9, 100),
  asset('audio.ui.click.wood.v1', 'ui-click-wood.wav', 'ui-secondary', 1, 100),
  asset('audio.command.confirmed.v1', 'command-confirmed.wav', 'command', 0.55, 1_200),
  asset('audio.book.page.light.v1', 'book-page-light.wav', 'ui-book', 0.55, 280),
  asset('audio.book.open.v1', 'book-open.wav', 'ui-book', 0.7, 600),
  asset('audio.record.brush.v1', 'record-brush.wav', 'record', 0.85, 500),
  asset('audio.record.seal.v1', 'record-seal.wav', 'record', 0.7, 900),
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
