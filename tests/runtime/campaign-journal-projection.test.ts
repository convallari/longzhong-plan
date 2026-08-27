import { describe, expect, it } from 'vitest';

import type { WorldState } from '../../packages/contracts/src/index';
import { createCampaignWorldInitialState } from '../../packages/game-domain/src/index';
import { projectCampaignWorldView } from '../../packages/game-runtime/src/index';

function satisfyAttractor(state: WorldState, attractorId: string): WorldState {
  return {
    ...state,
    attractors: state.attractors.map((attractor) =>
      attractor.attractorId === attractorId
        ? { ...attractor, status: 'satisfied' as const }
        : attractor,
    ),
  };
}

describe('campaign journal projection', () => {
  it('unlocks only grounded journal entries and keeps future people out of the first act', () => {
    const view = projectCampaignWorldView(createCampaignWorldInitialState());

    expect(view.journalEntries.map((entry) => entry.entryId)).toEqual([
      'journal.artifact.eight-gates-formation',
    ]);
    expect(view.relationships.map((relationship) => relationship.characterId)).toEqual([
      'liu-bei',
      'xu-shu',
      'zhao-yun',
      'cao-ren',
    ]);
    expect(view.duties).toEqual([
      {
        dutyId: 'duty.act1.field-verification',
        label: '前线核验：分清亲见与推断，将可靠军情带回',
      },
    ]);
    expect(
      view.relationships.some((relationship) => relationship.characterId === 'zhuge-liang'),
    ).toBe(false);
  });

  it('projects stable portraits and related people after the matching history node occurs', () => {
    const initial = createCampaignWorldInitialState();
    const state = satisfyAttractor(initial, 'attractor.act1.xushu-recognizes-formation');
    const view = projectCampaignWorldView(state);
    const allusion = view.journalEntries.find(
      (entry) => entry.entryId === 'journal.allusion.xushu-breaks-eight-gates',
    );

    expect(allusion).toMatchObject({
      kind: 'allusion',
      title: '徐庶识阵',
      sourceLabel: '《三国演义》第三十六回',
    });
    expect(allusion?.relatedCharacters.map((character) => character.characterId)).toEqual([
      'xu-shu',
      'zhao-yun',
      'cao-ren',
    ]);
    expect(
      view.relationships.find((relationship) => relationship.characterId === 'xu-shu')?.portrait,
    ).toMatchObject({
      assetId: 'portrait.character.xu-shu.v001',
      src: '/assets/art/characters/portrait_character_xu_shu_v001.jpg',
    });
    expect(
      view.relationships.find((relationship) => relationship.characterId === 'cao-ren')?.portrait,
    ).toBeNull();
  });
});
