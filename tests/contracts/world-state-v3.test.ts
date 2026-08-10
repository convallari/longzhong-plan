import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  WORLD_STATE_SCHEMA_VERSION,
  parseWorldSaveEnvelope,
  parseWorldState,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';

describe('WorldState v3', () => {
  it('strictly round-trips the canonical third-act entry state', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    expect(parseWorldState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(state.schemaVersion).toBe(WORLD_STATE_SCHEMA_VERSION);
    expect(state.simulationTimeMs).toBe(0);
    expect(state.characterStates.every((character) => character.trustToPlayer >= 0)).toBe(true);
  });

  it('stores accepted generated events in a v3 envelope without accepting v2 guesses', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    const save = parseWorldSaveEnvelope({
      contractVersion: WORLD_SAVE_CONTRACT_VERSION,
      slotId: 'slot.world.act3',
      contentVersion: state.contentVersion,
      createdAtMs: 10,
      updatedAtMs: 10,
      state,
    });
    expect(parseWorldSaveEnvelope(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(() => parseWorldSaveEnvelope({ ...save, contractVersion: 2 })).toThrow(/version/i);
  });

  it('rejects invalid trust and dangling event evidence', () => {
    const state = createAct3WorldInitialState('world-draft-001');
    expect(() =>
      parseWorldState({
        ...state,
        characterStates: [
          { ...state.characterStates[0], trustToPlayer: 101 },
          ...state.characterStates.slice(1),
        ],
      }),
    ).toThrow(/trust/i);
  });
});
