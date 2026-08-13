import { describe, expect, it } from 'vitest';

import { parseWorldState } from '../../packages/contracts/src/index';
import {
  ACT3_WORLD_LOCATIONS,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function stateAt(locationId: string) {
  const state = createAct3WorldInitialState();
  return parseWorldState({
    ...state,
    playerState: { ...state.playerState, locationId },
    characterStates: state.characterStates.map((character) =>
      character.memoryDepth === 'core' ? { ...character, locationId, present: true } : character,
    ),
  });
}

describe('structured hard outcome ownership', () => {
  it('establishes the cottage boy before offering the first absence hard action', () => {
    const beforeEncounter = buildAct3WorldEvolutionRequest(
      stateAt(ACT3_WORLD_LOCATIONS.cottage),
      'request.world.first-visit-boy-encounter',
      'liu-bei',
    );
    expect(beforeEncounter.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.act3.encounter-cottage-boy',
        completion: 'open',
        establishCharacterIds: ['cottage-boy'],
        requiredFollowupCharacterIds: ['cottage-boy'],
      }),
    ]);
  });

  it('gives the first absence only to the established boy as a self-contained result', () => {
    const base = stateAt(ACT3_WORLD_LOCATIONS.cottage);
    const state = parseWorldState({
      ...base,
      facts: { ...base.facts, 'fact.act3.encountered-cottage-boy': true },
      characterStates: base.characterStates.map((character) =>
        character.characterId === 'cottage-boy'
          ? { ...character, locationId: ACT3_WORLD_LOCATIONS.cottage, present: true }
          : character,
      ),
    });
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.first-absence-by-boy',
      'cottage-boy',
    );
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.act3.confirm-first-visit-absence',
        completion: 'required',
      }),
    ]);
    expect(request.followup.maxNewResponses).toBe(0);
  });

  it('requires the Huang Chengyan encounter before the third-visit decision', () => {
    const base = stateAt(ACT3_WORLD_LOCATIONS.returnRoad);
    const state = parseWorldState({
      ...base,
      sceneId: 'scene.act3.return-after-second-visit',
      facts: {
        ...base.facts,
        'fact.act3.visit-count': 2,
        'fact.act3.letter-written-by-liu-bei': true,
        'fact.act3.letter-received-by-zhuge-jun': true,
      },
      attractors: base.attractors.map((attractor, index) =>
        index < 3 ? { ...attractor, status: 'satisfied', pressure: 100 } : attractor,
      ),
    });
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.huang-before-third-decision',
      'liu-bei',
    );
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.act3.encounter-huang-chengyan',
        completion: 'open',
      }),
    ]);
  });
});
