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
  buildGameActionForFreeText,
  buildGameActionForOption,
  eligibleFirstSlicePhases,
  projectFirstSliceInteractionOptions,
  projectFirstSliceView,
} from '../../packages/game-runtime/src/index';

function semanticStateKey(state: GameState): string {
  return JSON.stringify({
    sceneId: state.sceneId,
    confirmedFacts: state.confirmedFacts,
    consumedActionIds: [...state.consumedActionIds].sort(),
    dutyIds: [...state.playerState.dutyIds].sort(),
    characterStates: state.characterStates,
    openMatters: state.openMatters,
  });
}

describe('draft-005 reachable presentation graph', () => {
  it('projects every spread and exposes only locally accepted candidates', () => {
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

      const reloaded = parseGameState(JSON.parse(JSON.stringify(state)));
      const views = eligibleFirstSlicePhases(state).map((phase) =>
        projectFirstSliceView(state, phase.spreadId),
      );
      expect(views.length).toBeGreaterThan(0);
      for (const view of views) {
        expect(projectFirstSliceView(reloaded, view.pagination.spreadId)).toEqual(view);
        expect(new Set(view.lines.map((line) => line.lineId)).size).toBe(view.lines.length);
        expect(JSON.stringify(view)).not.toMatch(/variant\.|fact\.|phaseId|knowledgeBoundary/);
      }

      const completion = views.find((view) => view.completion !== null);
      if (completion !== undefined) {
        expect(completion.options).toEqual([]);
        expect(state.sceneId).toBe(FIRST_SLICE_SCENE_IDS.departureEcho);
        expect(state.confirmedFacts[FIRST_SLICE_FACT_IDS.kongmingAgreedToServe]).toBe(true);
        completions.add(completion.completion!);
        continue;
      }

      const uniqueOptions = new Map(
        eligibleFirstSlicePhases(state)
          .flatMap((phase) =>
            projectFirstSliceInteractionOptions(state, phase).map((option) => ({
              option,
              freeText: phase.interactionWindow.freeText && option.kind !== 'continue',
            })),
          )
          .map((entry) => [entry.option.actionId, entry]),
      );
      expect(uniqueOptions.size).toBeGreaterThan(0);
      for (const { option, freeText } of uniqueOptions.values()) {
        commandIndex += 1;
        const action = freeText
          ? buildGameActionForFreeText(
              option,
              `command.graph.${commandIndex}`,
              `图遍历原话${commandIndex}`,
            )
          : buildGameActionForOption(option, `command.graph.${commandIndex}`);
        const decision = decideFirstSliceAction(state, action);
        expect(decision.accepted).toBe(true);
        expect(decision.events).toHaveLength(1);
        queue.push(decision.state);
      }
    }

    expect(visited.size).toBeGreaterThan(50);
    expect(completions).toEqual(new Set(['third_visit_complete']));
  });
});
