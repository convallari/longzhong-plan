import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  applyAct3WorldProposal,
  advanceWorldClock,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

describe('world semantic provenance safety', () => {
  it("never offers meeting Kongming or writing Liu Bei's letter to another actor", () => {
    const state = advanceWorldClock(createAct3WorldInitialState(), 400_000);
    const liuRequest = buildAct3WorldEvolutionRequest(
      state,
      'request.world.actions.liu',
      'liu-bei',
    );
    const zhangRequest = buildAct3WorldEvolutionRequest(
      state,
      'request.world.actions.zhang',
      'zhang-fei',
    );
    expect(liuRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.meet-kongming',
    );
    expect(zhangRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.liu-bei-write-letter',
    );
    expect(zhangRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.move',
    );
  });
});

describe('world player-statement safety', () => {
  it('rejects attributing the player laughter to Liu Bei', () => {
    const state = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.player-laugh-attribution',
      '哈哈',
    );
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.player-laugh-attribution',
      'zhang-fei',
      '哈哈',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.respond-to-player',
      publicText: '兄长笑什么？莫非觉得我说得太直？',
      observableAction: '张飞看向你。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '直率',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /attributes the player input/i,
    );
  });

  it('rejects claiming two failed visits before either visit occurred', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.unoccurred-visits',
      'zhang-fei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.observe-situation',
      publicText: '两次都扑空，我心里自然不痛快。',
      observableAction: '张飞抱臂而立。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '不快',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /unrecorded visit history/i,
    );
  });
});
