import type { CampaignAudioCue } from './audio-cues.js';

export type CampaignMusicCue = Extract<
  CampaignAudioCue,
  | 'musicCover'
  | 'musicAct1'
  | 'musicAct2'
  | 'musicAct3'
  | 'musicAct4'
  | 'musicAct5'
  | 'musicAct6'
  | 'musicEpilogue'
>;

export interface CampaignMusicView {
  readonly act: { readonly actId: string };
  readonly biography?: { readonly status: string };
}

const ACT_MUSIC: Readonly<Record<string, CampaignMusicCue>> = {
  'act1.xinye-trial': 'musicAct1',
  'act2.xushu-departure': 'musicAct2',
  'act3.two-visits': 'musicAct3',
  'act4.third-visit': 'musicAct4',
  'act5.new-command': 'musicAct5',
  'act6.bowang': 'musicAct6',
};

/** Stable state-to-score routing; it never infers music from generated prose. */
export function campaignMusicForView(view: CampaignMusicView | null): CampaignMusicCue {
  if (view === null) return 'musicCover';
  if (view.biography?.status === 'ready') return 'musicEpilogue';
  return ACT_MUSIC[view.act.actId] ?? 'musicCover';
}
