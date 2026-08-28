import { describe, expect, it } from 'vitest';

import { planCampaignAudioTransition } from '../../apps/game-web/src/audio/campaign-audio-transition.js';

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

  it('binds authored history moments to one stable narrative cue', () => {
    const previous = view({
      actId: 'act2.xushu-departure',
      locationId: 'location.act2.xinye-camp',
      attractorIds: ['attractor.act2.forged-letter-arrives'],
    });
    const next = view({
      actId: 'act2.xushu-departure',
      locationId: 'location.act2.departure-road',
      attractorIds: ['attractor.act2.forged-letter-arrives', 'attractor.act2.xushu-leaves'],
    });

    expect(planCampaignAudioTransition(previous, next)).toEqual(['narrativeHoof']);
  });

  it('uses the location transition only when no stronger authored moment was committed', () => {
    const previous = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.command-tent',
    });
    const next = view({
      actId: 'act5.new-command',
      locationId: 'location.act5.bowang-preparation',
    });

    expect(planCampaignAudioTransition(previous, next)).toEqual(['sceneTransitionWind']);
    expect(planCampaignAudioTransition(next, next)).toEqual([]);
  });

  it('uses the latest committed authored moment instead of stacking several sounds', () => {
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

    expect(planCampaignAudioTransition(previous, next)).toEqual(['narrativeProgress']);
  });
});
