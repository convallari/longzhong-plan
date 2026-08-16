import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  advanceWorldClock,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

// The cases share one structural counterexample matrix and are intentionally kept together.
// eslint-disable-next-line max-lines-per-function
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

  it('treats generated prose as untrusted display text, not as a source of world effects', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.prose-does-not-authorize-effects',
      'zhang-fei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.observe-situation',
      beats: [
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text: '两次都扑空，明日后日也再来；刘备方才大笑。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '张飞仍站在当前地点。' },
      ],
      responseRequiredFromCharacterIds: [],
      interactionObligationKind: null,
      interactionObligationResolution: null,
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '不快',
      destinationLocationId: null,
      completedActionTag: null,
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toEqual(response);
    expect(response.actionTag).toBe('world-action.act3.observe-situation');
    expect(response.destinationLocationId).toBeNull();
    expect(response.commitmentUpdates).toEqual([]);
  });

  it('rejects a structural hard-node claim even when its prose looks plausible', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.unavailable-hard-action',
      'zhang-fei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.liu-bei-write-letter',
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '刘备已经亲笔写完书信。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '书信已经写成。' },
      ],
      responseRequiredFromCharacterIds: [],
      interactionObligationKind: null,
      interactionObligationResolution: null,
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '平静',
      destinationLocationId: null,
      completedActionTag: 'world-action.act3.liu-bei-write-letter',
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, response)).toThrow(
      /action is not allowed/i,
    );
  });
});
