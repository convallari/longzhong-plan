import type { CampaignAudioCue } from './audio-cues.js';

export interface CampaignAudioTransitionView {
  readonly act: { readonly actId: string };
  readonly location: { readonly locationId: string };
  readonly historyEntries: readonly { readonly attractorId: string }[];
}

const ATTRACTOR_CUES: Readonly<Record<string, CampaignAudioCue>> = {
  'attractor.act1.xushu-recognizes-formation': 'intelReceived',
  'attractor.act1.zhaoyun-breaks-formation': 'narrativeThrust',
  'attractor.act1.caoren-setback': 'narrativeImpact',
  'attractor.act2.forged-letter-arrives': 'intelReceived',
  'attractor.act2.xushu-leaves': 'narrativeHoof',
  'attractor.act2.xushu-recommends-kongming': 'intelReceived',
  'attractor.act3.first-visit-absence': 'narrativeFootstep',
  'attractor.act3.second-visit-absence': 'narrativeFootstep',
  'attractor.act3.liu-bei-letter': 'recordCommitted',
  'attractor.act4.dismount-half-li': 'narrativeHoof',
  'attractor.act4.kongming-serves': 'achievementUnlocked',
  'attractor.act5.xiahoudun-attacks': 'intelReceived',
  'attractor.act5.kongming-deploys-bowang': 'commandConfirmed',
  'attractor.act5.generals-obey-orders': 'commandConfirmed',
  'attractor.act6.lure-enemy': 'narrativeLureHoof',
  'attractor.act6.ambush-and-fire': 'narrativeRanged',
  'attractor.act6.bowang-victory': 'narrativeProgress',
};

const LOCATION_ATMOSPHERE_CUES: Readonly<
  Record<string, Readonly<Record<string, CampaignAudioCue>>>
> = {
  'act3.two-visits': {
    'location.act3.longzhong-village': 'sceneTransitionWind',
  },
  'act5.new-command': {
    'location.act5.bowang-preparation': 'sceneTransitionWind',
  },
};

/** At most one cue is emitted for one committed world transition. */
export function planCampaignAudioTransition(
  previous: CampaignAudioTransitionView | null,
  next: CampaignAudioTransitionView | null,
): readonly CampaignAudioCue[] {
  if (previous === null || next === null || previous.act.actId !== next.act.actId) return [];

  const previousAttractors = new Set(previous.historyEntries.map(({ attractorId }) => attractorId));
  const latestAuthoredCue = [...next.historyEntries]
    .reverse()
    .find(({ attractorId }) => !previousAttractors.has(attractorId) && ATTRACTOR_CUES[attractorId]);
  if (latestAuthoredCue !== undefined) {
    return [ATTRACTOR_CUES[latestAuthoredCue.attractorId] as CampaignAudioCue];
  }

  if (previous.location.locationId === next.location.locationId) return [];
  const atmosphereCue = LOCATION_ATMOSPHERE_CUES[next.act.actId]?.[next.location.locationId];
  return atmosphereCue === undefined ? [] : [atmosphereCue];
}
