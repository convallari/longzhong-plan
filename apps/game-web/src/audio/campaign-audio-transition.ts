import type { CampaignAudioCue } from './audio-cues.js';

export interface CampaignAudioTransitionView {
  readonly act: { readonly actId: string };
  readonly location: { readonly locationId: string };
  readonly historyEntries: readonly { readonly attractorId: string }[];
}

export interface CampaignAudioFeedbackView {
  readonly recentMetricEvidence?: readonly {
    readonly evidenceId: string;
    readonly delta: number;
  }[];
  readonly journalEntries?: readonly { readonly entryId: string }[];
}

const ATTRACTOR_CUES: Readonly<Record<string, readonly CampaignAudioCue[]>> = {
  'attractor.act1.xushu-recognizes-formation': ['intelReceived'],
  'attractor.act1.zhaoyun-breaks-formation': ['narrativeThrust'],
  'attractor.act1.caoren-setback': ['narrativeImpact'],
  'attractor.act2.forged-letter-arrives': ['intelReceived'],
  'attractor.act2.xushu-leaves': ['narrativeHoof'],
  'attractor.act2.xushu-recommends-kongming': ['intelReceived'],
  'attractor.act3.first-visit-absence': ['narrativeFootstep'],
  'attractor.act3.second-visit-absence': ['narrativeFootstep'],
  'attractor.act3.liu-bei-letter': ['recordCommitted'],
  'attractor.act3.decide-third-visit': ['choiceTension1'],
  'attractor.act4.dismount-half-li': ['narrativeHoof'],
  // The lone wait outside the cottage is intentionally left unscored.
  'attractor.act4.liu-bei-waits-alone': [],
  'attractor.act4.guan-yu-restrains-zhang-fei': ['choiceTension2'],
  'attractor.act4.kongming-wakes-naturally': ['narrativeWakeRustle'],
  'attractor.act4.longzhong-private-counsel': ['sceneCurtainWind'],
  'attractor.act4.kongming-serves': ['achievementUnlocked'],
  'attractor.act5.xiahoudun-attacks': ['intelReceived'],
  'attractor.act5.kongming-deploys-bowang': ['commandConfirmed', 'narrativeTacticalMap'],
  'attractor.act5.generals-obey-orders': ['commandConfirmed'],
  'attractor.act6.lure-enemy': ['narrativeLureHoof', 'narrativeBattleSignal'],
  'attractor.act6.ambush-and-fire': ['narrativeRanged', 'narrativeFireAssault'],
  'attractor.act6.bowang-victory': ['narrativeProgress', 'narrativeVictorySequence'],
};

const LOCATION_ATMOSPHERE_CUES: Readonly<
  Record<string, Readonly<Record<string, CampaignAudioCue>>>
> = {
  'act3.two-visits': {
    'location.act3.longzhong-village': 'sceneTransitionWind',
    'location.act3.cottage-exterior': 'ambienceCottage',
    'location.act3.return-road': 'ambienceDepartureRoad',
  },
  'act2.xushu-departure': {
    'location.act2.xinye-camp': 'ambienceXinyeCamp',
    'location.act2.departure-road': 'ambienceDepartureRoad',
  },
  'act4.third-visit': {
    'location.act4.cottage-road': 'ambienceCottageRoad',
    'location.act4.cottage-outer-post': 'ambienceCottage',
  },
  'act5.new-command': {
    'location.act5.command-tent': 'ambienceCommandTent',
    'location.act5.bowang-preparation': 'ambienceNightCamp1',
  },
};

const ACT_ENTRY_CUES: Readonly<Record<string, CampaignAudioCue>> = {
  'act1.xinye-trial': 'ambienceMountainCamp',
  'act2.xushu-departure': 'ambienceXinyeCamp',
  'act3.two-visits': 'ambienceXinyeResidence',
  'act4.third-visit': 'ambienceCottageRoad',
  'act5.new-command': 'ambienceCommandTent',
  'act6.bowang': 'ambienceNightCamp2',
};

/** Emits one primary cue plus, where authored, one supporting foley cue. */
export function planCampaignAudioTransition(
  previous: CampaignAudioTransitionView | null,
  next: CampaignAudioTransitionView | null,
): readonly CampaignAudioCue[] {
  if (previous === null || next === null || previous.act.actId !== next.act.actId) return [];

  const previousAttractors = new Set(previous.historyEntries.map(({ attractorId }) => attractorId));
  const latestAuthoredMoment = [...next.historyEntries]
    .reverse()
    .find(
      ({ attractorId }) =>
        !previousAttractors.has(attractorId) &&
        Object.prototype.hasOwnProperty.call(ATTRACTOR_CUES, attractorId),
    );
  if (latestAuthoredMoment !== undefined) {
    return ATTRACTOR_CUES[latestAuthoredMoment.attractorId] ?? [];
  }

  if (previous.location.locationId === next.location.locationId) return [];
  const atmosphereCue = LOCATION_ATMOSPHERE_CUES[next.act.actId]?.[next.location.locationId];
  return atmosphereCue === undefined ? [] : [atmosphereCue];
}

export function planCampaignActEntryAudio(actId: string): readonly CampaignAudioCue[] {
  const cue = ACT_ENTRY_CUES[actId];
  return cue === undefined ? [] : [cue];
}

export function planCampaignFeedbackAudio(
  previous: CampaignAudioFeedbackView | null,
  next: CampaignAudioFeedbackView | null,
): readonly CampaignAudioCue[] {
  if (previous === null || next === null) return [];

  const previousEvidence = new Set(
    (previous.recentMetricEvidence ?? []).map(({ evidenceId }) => evidenceId),
  );
  const latestEvidence = [...(next.recentMetricEvidence ?? [])]
    .reverse()
    .find(({ evidenceId, delta }) => !previousEvidence.has(evidenceId) && delta !== 0);
  if (latestEvidence !== undefined) {
    return [latestEvidence.delta > 0 ? 'growthAdvance' : 'growthCost'];
  }

  const previousJournals = new Set((previous.journalEntries ?? []).map(({ entryId }) => entryId));
  const unlockedJournal = [...(next.journalEntries ?? [])]
    .reverse()
    .find(({ entryId }) => !previousJournals.has(entryId));
  return unlockedJournal === undefined ? [] : ['journalUnlocked'];
}
