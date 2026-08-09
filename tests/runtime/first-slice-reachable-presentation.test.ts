import { describe, expect, it } from 'vitest';

import { FIRST_SLICE_CONTENT_VERSION } from '../../packages/chapter-content/src/index';
import { parseGameState, type GameState } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_SCENE_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '../../packages/game-domain/src/index';
import {
  buildGameActionForOption,
  projectFirstSliceView,
} from '../../packages/game-runtime/src/index';

function semanticStateKey(state: GameState): string {
  return JSON.stringify({
    actId: state.actId,
    sceneId: state.sceneId,
    confirmedFacts: state.confirmedFacts,
    consumedActionIds: [...state.consumedActionIds].sort(),
    dutyIds: [...state.playerState.dutyIds].sort(),
    characterStates: state.characterStates,
    openMatters: state.openMatters,
  });
}

describe('first-slice reachable presentation graph', () => {
  it('projects every reachable state and only exposes domain-accepted actions', () => {
    const queue = [createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION)];
    const visited = new Set<string>();
    const completions = new Set<string>();
    let commandIndex = 0;

    while (queue.length > 0) {
      const state = queue.shift()!;
      const key = semanticStateKey(state);
      if (visited.has(key)) continue;
      visited.add(key);
      expect(visited.size).toBeLessThan(5_000);

      const view = projectFirstSliceView(state);
      const reloaded = parseGameState(JSON.parse(JSON.stringify(state)));
      expect(projectFirstSliceView(reloaded)).toEqual(view);
      const primaryLineIds = new Set(view.lines.map((line) => line.lineId));
      expect(view.recapLines.some((line) => primaryLineIds.has(line.lineId))).toBe(false);
      expect(JSON.stringify(view)).not.toMatch(/duty\.future-question-candidate|variant\.|fact\./);
      if (view.interaction === 'complete') {
        expect(view.options).toEqual([]);
        expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
        expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]).toBe(true);
        completions.add(view.completion!);
        continue;
      }

      expect(view.options.length).toBeGreaterThan(0);
      for (const option of view.options) {
        commandIndex += 1;
        const action = buildGameActionForOption(option, `command.graph.${commandIndex}`);
        const decision = decideFirstSliceAction(state, action);
        expect(decision.accepted).toBe(true);
        expect(decision.events.length).toBeGreaterThan(0);
        queue.push(decision.state);
      }
    }

    expect(visited.size).toBeGreaterThan(40);
    expect(completions).toEqual(new Set(['third_visit_complete']));
  });
});
