export type CampaignAudioUsage =
  | 'ui-confirm'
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
  asset('audio.ui.click.soft.v1', 'ui-click-soft.wav', 'ui-confirm', 0.42, 100),
  asset('audio.command.confirmed.v1', 'command-confirmed.wav', 'command', 0.42, 1_200),
  asset('audio.book.page.heavy.v1', 'book-page-heavy.wav', 'ui-book', 0.35, 280),
  asset('audio.book.open.v1', 'book-open.wav', 'ui-book', 0.42, 600),
  asset('audio.record.brush.v1', 'record-brush.wav', 'record', 0.62, 500),
  asset('audio.intel.received.v1', 'intel-received.wav', 'intel', 0.24, 1_200),
  asset('audio.character.open.jade.v1', 'character-open-jade.wav', 'character-record', 0.32, 700),
  asset('audio.achievement.unlock.v1', 'achievement-unlock.wav', 'achievement', 0.48, 1_500),
  asset('audio.judgment.favorable.v1', 'judgment-favorable.wav', 'judgment', 0.5, 900),
  asset('audio.judgment.unfavorable.v1', 'judgment-unfavorable.wav', 'judgment', 0.16, 900),
  asset('audio.transition.wind.v1', 'transition-wind.wav', 'scene-transition', 0.55, 1_200),
  asset(
    'audio.transition.important.v1',
    'transition-important.wav',
    'scene-transition',
    0.4,
    1_800,
  ),
  asset('audio.narrative.hoof.1.v1', 'narrative-hoof-1.wav', 'narrative-foley', 0.38, 900),
  asset('audio.narrative.ranged.1.v1', 'narrative-ranged-1.wav', 'narrative-foley', 0.25, 900),
  asset('audio.narrative.thrust.2.v1', 'narrative-thrust-2.wav', 'narrative-foley', 0.26, 900),
  asset(
    'audio.narrative.impact.standard.2.v1',
    'narrative-impact-standard-2.wav',
    'narrative-foley',
    0.18,
    900,
  ),
  asset(
    'audio.narrative.progress.1.v1',
    'narrative-progress-1.wav',
    'narrative-foley',
    0.24,
    1_200,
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
