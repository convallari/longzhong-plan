import { describe, expect, it } from 'vitest';

import {
  planCampaignActEntryAudio,
  planCampaignAudioTransition,
  planCampaignFeedbackAudio,
} from '../../apps/game-web/src/audio/campaign-audio-transition.js';

interface AudioViewInput {
  readonly actId: string;
  readonly locationId: string;
  readonly attractorIds?: readonly string[];
}

function view({ actId, locationId, attractorIds = [] }: AudioViewInput) {
  return {
    act: { actId },
    location: { locationId },
    historyEntries: attractorIds.map((attractorId) => ({ attractorId })),
  };
}

function feedbackView({
  evidence = [],
  journals = [],
}: {
  readonly evidence?: readonly { readonly evidenceId: string; readonly delta: number }[];
  readonly journals?: readonly string[];
}) {
  return {
    recentMetricEvidence: evidence,
    journalEntries: journals.map((entryId) => ({ entryId })),
  };
}

describe('campaign audio transition planning', () => {
  it('does not replay historical sound when loading a save or entering a new act', () => {
    const loaded = view({
      actId: 'act2.xushu-departure',
      locationId: 'location.act2.departure-road',
      attractorIds: ['attractor.act2.xushu-leaves'],
    });

    expect(planCampaignAudioTransition(null, loaded)).toEqual([]);
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act1.xinye-trial', locationId: 'location.act1.xinye-field' }),
        loaded,
      ),
    ).toEqual([]);
  });

  it('binds every authored history moment except the intentional quiet wait', () => {
    const cases = [
      ['act3.two-visits', 'attractor.act3.decide-third-visit', ['choiceTension1']],
      ['act4.third-visit', 'attractor.act4.guan-yu-restrains-zhang-fei', ['choiceTension2']],
      ['act4.third-visit', 'attractor.act4.kongming-wakes-naturally', ['narrativeWakeRustle']],
      ['act4.third-visit', 'attractor.act4.longzhong-private-counsel', ['sceneCurtainWind']],
      [
        'act5.new-command',
        'attractor.act5.kongming-deploys-bowang',
        ['commandConfirmed', 'narrativeTacticalMap'],
      ],
      ['act6.bowang', 'attractor.act6.lure-enemy', ['narrativeLureHoof', 'narrativeBattleSignal']],
      [
        'act6.bowang',
        'attractor.act6.ambush-and-fire',
        ['narrativeRanged', 'narrativeFireAssault'],
      ],
      [
        'act6.bowang',
        'attractor.act6.bowang-victory',
        ['narrativeProgress', 'narrativeVictorySequence'],
      ],
    ] as const;

    for (const [actId, attractorId, expected] of cases) {
      expect(
        planCampaignAudioTransition(
          view({ actId, locationId: 'location.test' }),
          view({ actId, locationId: 'location.test', attractorIds: [attractorId] }),
        ),
        attractorId,
      ).toEqual(expected);
    }

    expect(
      planCampaignAudioTransition(
        view({ actId: 'act4.third-visit', locationId: 'location.act4.cottage-outer-post' }),
        view({
          actId: 'act4.third-visit',
          locationId: 'location.act4.cottage-outer-post',
          attractorIds: ['attractor.act4.liu-bei-waits-alone'],
        }),
      ),
    ).toEqual([]);
  });
});

describe('campaign authored foley planning', () => {
  it('distinguishes walking visits from the mounted Bowang lure', () => {
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act3.two-visits', locationId: 'location.act3.longzhong-village' }),
        view({
          actId: 'act3.two-visits',
          locationId: 'location.act3.longzhong-village',
          attractorIds: ['attractor.act3.first-visit-absence'],
        }),
      ),
    ).toEqual(['narrativeFootstep']);

    expect(
      planCampaignAudioTransition(
        view({ actId: 'act6.bowang', locationId: 'location.act6.bowang-field' }),
        view({
          actId: 'act6.bowang',
          locationId: 'location.act6.bowang-field',
          attractorIds: ['attractor.act6.lure-enemy'],
        }),
      ),
    ).toEqual(['narrativeLureHoof', 'narrativeBattleSignal']);
  });
});

describe('campaign atmosphere punctuation', () => {
  it('gives every stable location a finite authored atmosphere policy', () => {
    const commandTent = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.command-tent',
    });
    const bowangPreparation = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.bowang-preparation',
    });
    const beforeSnow = view({
      actId: 'act3.two-visits',
      locationId: 'location.act3.xinye-residence',
    });
    const snowVisit = view({
      actId: 'act3.two-visits',
      locationId: 'location.act3.longzhong-village',
    });
    const cottage = view({
      actId: 'act4.third-visit',
      locationId: 'location.act4.cottage-outer-post',
    });

    expect(planCampaignAudioTransition(commandTent, bowangPreparation)).toEqual([
      'ambienceNightCamp1',
    ]);
    expect(planCampaignAudioTransition(beforeSnow, snowVisit)).toEqual(['sceneTransitionWind']);
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act4.third-visit', locationId: 'location.act4.cottage-road' }),
        cottage,
      ),
    ).toEqual(['ambienceCottage']);
    expect(planCampaignAudioTransition(snowVisit, snowVisit)).toEqual([]);
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act3.two-visits', locationId: 'location.act3.xinye-residence' }),
        view({ actId: 'act3.two-visits', locationId: 'location.act3.cottage-exterior' }),
      ),
    ).toEqual(['ambienceCottage']);
  });

  it('covers return roads and camps with finite authored atmosphere variants', () => {
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act3.two-visits', locationId: 'location.act3.cottage-exterior' }),
        view({ actId: 'act3.two-visits', locationId: 'location.act3.return-road' }),
      ),
    ).toEqual(['ambienceDepartureRoad']);
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act2.xushu-departure', locationId: 'location.act2.xinye-camp' }),
        view({ actId: 'act2.xushu-departure', locationId: 'location.act2.departure-road' }),
      ),
    ).toEqual(['ambienceDepartureRoad']);
    expect(
      planCampaignAudioTransition(
        view({ actId: 'act5.new-command', locationId: 'location.act5.bowang-preparation' }),
        view({ actId: 'act5.new-command', locationId: 'location.act5.command-tent' }),
      ),
    ).toEqual(['ambienceCommandTent']);
  });
});

describe('campaign atmosphere priority', () => {
  it('lets a committed authored moment take priority over an atmosphere punctuation', () => {
    const previous = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.command-tent',
    });
    const next = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.bowang-preparation',
      attractorIds: ['attractor.act5.xiahoudun-attacks'],
    });

    expect(planCampaignAudioTransition(previous, next)).toEqual(['intelReceived']);
  });

  it('uses only the latest committed authored moment and its supporting foley', () => {
    const previous = view({
      actId: 'act6.bowang',
      locationId: 'location.act6.bowang-field',
    });
    const next = view({
      actId: 'act6.bowang',
      locationId: 'location.act6.bowang-field',
      attractorIds: [
        'attractor.act6.lure-enemy',
        'attractor.act6.ambush-and-fire',
        'attractor.act6.bowang-victory',
      ],
    });

    expect(planCampaignAudioTransition(previous, next)).toEqual([
      'narrativeProgress',
      'narrativeVictorySequence',
    ]);
  });
});

describe('campaign act-entry audio', () => {
  it('punctuates all six act entries with finite scene-specific atmospheres', () => {
    expect(planCampaignActEntryAudio('act1.xinye-trial')).toEqual(['ambienceMountainCamp']);
    expect(planCampaignActEntryAudio('act2.xushu-departure')).toEqual(['ambienceXinyeCamp']);
    expect(planCampaignActEntryAudio('act3.two-visits')).toEqual(['ambienceXinyeResidence']);
    expect(planCampaignActEntryAudio('act4.third-visit')).toEqual(['ambienceCottageRoad']);
    expect(planCampaignActEntryAudio('act5.new-command')).toEqual(['ambienceCommandTent']);
    expect(planCampaignActEntryAudio('act6.bowang')).toEqual(['ambienceNightCamp2']);
  });
});

describe('campaign feedback audio', () => {
  it('degrades silently for legacy or minimal views without feedback arrays', () => {
    expect(planCampaignFeedbackAudio({}, {})).toEqual([]);
  });

  it('does not replay growth or journal history on load', () => {
    expect(
      planCampaignFeedbackAudio(
        null,
        feedbackView({
          evidence: [{ evidenceId: 'evidence.saved', delta: 1 }],
          journals: ['journal.saved'],
        }),
      ),
    ).toEqual([]);
  });

  it('distinguishes growth, cost, and journal unlock from stable committed IDs', () => {
    const empty = feedbackView({});
    expect(
      planCampaignFeedbackAudio(
        empty,
        feedbackView({ evidence: [{ evidenceId: 'evidence.up', delta: 1 }] }),
      ),
    ).toEqual(['growthAdvance']);
    expect(
      planCampaignFeedbackAudio(
        empty,
        feedbackView({ evidence: [{ evidenceId: 'evidence.down', delta: -1 }] }),
      ),
    ).toEqual(['growthCost']);
    expect(planCampaignFeedbackAudio(empty, feedbackView({ journals: ['journal.new'] }))).toEqual([
      'journalUnlocked',
    ]);
  });
});
