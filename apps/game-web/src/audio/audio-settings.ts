export const AUDIO_SETTINGS_STORAGE_KEY = 'longzhong.campaign.audio-settings.v1';
export const DEFAULT_MUSIC_VOLUME = 0.25;

export interface CampaignAudioSettings {
  readonly enabled: boolean;
  readonly effectsVolume: number;
  readonly musicVolume: number;
  readonly muted: boolean;
}

export const DEFAULT_CAMPAIGN_AUDIO_SETTINGS: CampaignAudioSettings = Object.freeze({
  enabled: true,
  effectsVolume: 0.7,
  musicVolume: DEFAULT_MUSIC_VOLUME,
  muted: false,
});

export interface AudioSettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function parseVolume(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    ? value
    : null;
}

export function parseCampaignAudioSettings(value: string | null): CampaignAudioSettings {
  if (value === null) {
    return DEFAULT_CAMPAIGN_AUDIO_SETTINGS;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_CAMPAIGN_AUDIO_SETTINGS;
    }
    const candidate = parsed as Record<string, unknown>;
    const effectsVolume = parseVolume(candidate.effectsVolume);
    const musicVolume =
      candidate.musicVolume === undefined
        ? DEFAULT_CAMPAIGN_AUDIO_SETTINGS.musicVolume
        : parseVolume(candidate.musicVolume);
    if (
      typeof candidate.enabled !== 'boolean' ||
      typeof candidate.muted !== 'boolean' ||
      effectsVolume === null ||
      musicVolume === null
    ) {
      return DEFAULT_CAMPAIGN_AUDIO_SETTINGS;
    }
    return {
      enabled: candidate.enabled,
      effectsVolume,
      musicVolume,
      muted: candidate.muted,
    };
  } catch {
    return DEFAULT_CAMPAIGN_AUDIO_SETTINGS;
  }
}

export class CampaignAudioSettingsStore {
  public constructor(private readonly storage: AudioSettingsStorage) {}

  public read(): CampaignAudioSettings {
    return parseCampaignAudioSettings(this.storage.getItem(AUDIO_SETTINGS_STORAGE_KEY));
  }

  public write(settings: CampaignAudioSettings): CampaignAudioSettings {
    const effectsVolume = Number.isFinite(settings.effectsVolume)
      ? Math.min(1, Math.max(0, settings.effectsVolume))
      : DEFAULT_CAMPAIGN_AUDIO_SETTINGS.effectsVolume;
    const musicVolume = Number.isFinite(settings.musicVolume)
      ? Math.min(1, Math.max(0, settings.musicVolume))
      : DEFAULT_CAMPAIGN_AUDIO_SETTINGS.musicVolume;
    const normalized: CampaignAudioSettings = {
      enabled: settings.enabled,
      effectsVolume,
      musicVolume,
      muted: settings.muted,
    };
    this.storage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  public setMuted(muted: boolean): CampaignAudioSettings {
    return this.write({ ...this.read(), muted });
  }

  public setEffectsVolume(effectsVolume: number): CampaignAudioSettings {
    return this.write({ ...this.read(), effectsVolume });
  }

  public setMusicVolume(musicVolume: number): CampaignAudioSettings {
    return this.write({ ...this.read(), musicVolume });
  }
}
