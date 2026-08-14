export type CampaignAudioUsage =
  | 'ui-confirm'
  | 'ui-book'
  | 'save'
  | 'decision'
  | 'intel'
  | 'character-record'
  | 'achievement'
  | 'judgment'
  | 'scene-transition'
  | 'weather-thunder'
  | 'weather-rain';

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
 * Stable registry for the 36 accepted WAV deliveries. The runtime chooses an
 * entry by semantic event; it never cycles through assets merely to use them.
 */
export const CAMPAIGN_AUDIO_CATALOG = [
  asset('audio.ui.click.soft.v1', 'ui-click-soft.wav', 'ui-confirm', 0.46, 90),
  asset('audio.ui.click.wood.v1', 'ui-click-wood.wav', 'ui-confirm', 0.5, 90),
  asset('audio.decision.drum.1.v1', 'decision-drum-1.wav', 'decision', 0.68, 800),
  asset('audio.decision.drum.2.v1', 'decision-drum-2.wav', 'decision', 0.68, 800),
  asset('audio.decision.drum.3.v1', 'decision-drum-3.wav', 'decision', 0.68, 800),
  asset('audio.decision.drum.4.v1', 'decision-drum-4.wav', 'decision', 0.68, 800),
  asset('audio.book.page.heavy.v1', 'book-page-heavy.wav', 'ui-book', 0.5, 300),
  asset('audio.book.page.v1', 'book-page.wav', 'ui-book', 0.42, 220),
  asset('audio.book.open.1.v1', 'book-open-1.wav', 'ui-book', 0.5, 500),
  asset('audio.book.open.2.v1', 'book-open-2.wav', 'ui-book', 0.5, 500),
  asset('audio.book.open.3.v1', 'book-open-3.wav', 'ui-book', 0.5, 500),
  asset('audio.save.seal.v1', 'save-seal.wav', 'save', 0.52, 900),
  asset('audio.save.brush.v1', 'save-brush.wav', 'save', 0.46, 900),
  asset('audio.save.brush-seal.short.v1', 'save-brush-seal-short.wav', 'save', 0.55, 900),
  asset('audio.save.brush-seal.v1', 'save-brush-seal.wav', 'save', 0.55, 900),
  asset('audio.intel.received.v1', 'intel-received.wav', 'intel', 0.62, 900),
  asset(
    'audio.character.open.jade-combo.v1',
    'character-open-jade-combo.wav',
    'character-record',
    0.52,
    600,
  ),
  asset('audio.character.open.jade.v1', 'character-open-jade.wav', 'character-record', 0.5, 600),
  asset('audio.character.open.1.v1', 'character-open-1.wav', 'character-record', 0.46, 600),
  asset('audio.character.open.2.v1', 'character-open-2.wav', 'character-record', 0.46, 600),
  asset('audio.character.open.3.v1', 'character-open-3.wav', 'character-record', 0.46, 600),
  asset('audio.character.open.4.v1', 'character-open-4.wav', 'character-record', 0.46, 600),
  asset('audio.achievement.unlock.v1', 'achievement-unlock.wav', 'achievement', 0.64, 1_200),
  asset('audio.judgment.favorable.v1', 'judgment-favorable.wav', 'judgment', 0.55, 700),
  asset('audio.judgment.unfavorable.v1', 'judgment-unfavorable.wav', 'judgment', 0.55, 700),
  asset('audio.transition.sand.v1', 'transition-sand.wav', 'scene-transition', 0.4, 1_000),
  asset('audio.transition.wind.v1', 'transition-wind.wav', 'scene-transition', 0.4, 1_000),
  asset(
    'audio.transition.important.1.v1',
    'transition-important-1.wav',
    'scene-transition',
    0.52,
    1_500,
  ),
  asset(
    'audio.transition.important.2.v1',
    'transition-important-2.wav',
    'scene-transition',
    0.52,
    1_500,
  ),
  asset('audio.weather.thunder.1.v1', 'thunder-1.wav', 'weather-thunder', 0.58, 2_500),
  asset('audio.weather.thunder.2.v1', 'thunder-2.wav', 'weather-thunder', 0.58, 2_500),
  asset('audio.weather.thunder.3.v1', 'thunder-3.wav', 'weather-thunder', 0.58, 2_500),
  asset('audio.weather.thunder.4.v1', 'thunder-4.wav', 'weather-thunder', 0.58, 2_500),
  asset('audio.weather.rain.1.v1', 'rain-1.wav', 'weather-rain', 0.32, 1_000),
  asset('audio.weather.rain.2.v1', 'rain-2.wav', 'weather-rain', 0.32, 1_000),
  asset('audio.weather.rain.3.v1', 'rain-3.wav', 'weather-rain', 0.32, 1_000),
] as const satisfies readonly CampaignAudioAsset[];

export type CampaignAudioId = (typeof CAMPAIGN_AUDIO_CATALOG)[number]['id'];

const assetById = new Map<CampaignAudioId, CampaignAudioAsset>(
  CAMPAIGN_AUDIO_CATALOG.map((entry) => [entry.id, entry]),
);

export function getCampaignAudioAsset(id: CampaignAudioId): CampaignAudioAsset {
  const entry = assetById.get(id);
  if (entry === undefined) {
    throw new Error(`Unknown campaign audio id: ${id}`);
  }
  return entry;
}
