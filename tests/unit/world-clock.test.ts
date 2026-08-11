import { describe, expect, it } from 'vitest';

import {
  advanceWorldClock,
  advanceWorldToNextOpportunity,
  createAct3WorldInitialState,
  nextAct3WorldOpportunity,
  pauseWorld,
  resumeWorld,
} from '../../packages/game-domain/src/index';

describe('world simulation clock', () => {
  it('advances only the background scheduler during active play', () => {
    const state = createAct3WorldInitialState();
    const advanced = advanceWorldClock(state, 2_000);
    expect(advanced.simulationTimeMs).toBe(0);
    expect(
      advanced.characterStates.find((character) => character.characterId === 'liu-bei')
        ?.nextDecisionAtMs,
    ).toBe(1_000);
    const paused = pauseWorld(state, 'player');
    expect(advanceWorldClock(paused, 20_000)).toEqual(paused);
    expect(resumeWorld(paused)).toMatchObject({ paused: false, pauseReason: null });
  });

  it('finds a due character without inventing a fixed next page', () => {
    const state = advanceWorldClock(createAct3WorldInitialState(), 3_000);
    expect(nextAct3WorldOpportunity(state)).toMatchObject({
      actorId: 'liu-bei',
      reason: 'character_decision',
    });
    expect(state.sceneId).toBe('scene.act3.prepare-first-visit');
  });

  it('turns Continue into narrative readiness without real-time waiting', () => {
    const ready = advanceWorldToNextOpportunity(createAct3WorldInitialState());

    expect(nextAct3WorldOpportunity(ready)).toMatchObject({
      actorId: 'liu-bei',
      reason: 'character_decision',
    });
    expect(
      ready.characterStates.find((character) => character.characterId === 'liu-bei')
        ?.nextDecisionAtMs,
    ).toBe(0);
    expect(ready.simulationTimeMs).toBe(0);
  });
});
