import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  advanceWorldToNextOpportunity,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

let requestSequence = 0;

function proposal(
  request: AiWorldEvolutionRequest,
  actionTag: string,
  publicText: string,
  observableAction: string,
) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag,
    publicText,
    observableAction,
    addressedCharacterIds: [],
    timeAdvanceMs: 0,
    evidence: [],
    beliefUpdates: [],
    goalUpdate: null,
    emotionalState: '郑重',
    destinationLocationId: null,
    nextDecisionInMs: 45_000,
  });
}

function stateAfterOpening(): WorldState {
  const state = advanceWorldToNextOpportunity(createAct3WorldInitialState());
  const request = buildAct3WorldEvolutionRequest(
    state,
    `request.world.progression.${++requestSequence}`,
    'liu-bei',
  );
  return applyAct3WorldProposal(
    state,
    request,
    proposal(
      request,
      'world-action.act3.continue-current-goal',
      '今日便亲往隆中求访。',
      '刘备确认随行诸事已经齐备。',
    ),
  );
}

describe('third-act one-way story progression', () => {
  it('turns Continue into one complete story beat instead of a chain of location moves', () => {
    const state = stateAfterOpening();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.progression.first-visit',
      'liu-bei',
    );

    expect(request.allowedActions.map((action) => action.actionTag)).toEqual([
      ACT3_ADVANCE_STORY_ACTION,
    ]);
    expect(request.allowedActions[0]?.description).toContain('一次推进到下一个有意义的现场');
    expect(request.allowedActions[0]?.description).toContain('草庐外');
    expect(request.allowedActions[0]?.allowedLocationIds).toEqual([]);
    expect(request.constraints).toContain(
      '当前剧情从新野住处开始；本轮允许一次跨越必要路途或间隔，并必须最终建立草庐外这一现场。不要停在出门、赶路或“往某处去”的中间状态。',
    );
    expect(request.constraints.join('')).not.toContain('不得套用其他地点的出门、赶路或抵达描写');

    const result = applyAct3WorldProposal(
      state,
      request,
      proposal(
        request,
        ACT3_ADVANCE_STORY_ACTION,
        '一行人略过寻常路程，抵达草庐外。刘备上前整肃衣冠，准备叩问。',
        '队伍已抵达草庐外，在柴门与松竹之前停下。',
      ),
    );
    expect(result.playerState.locationId).toBe('location.act3.cottage-exterior');
    expect(result.eventLog).toHaveLength(2);
    expect(
      buildAct3WorldEvolutionRequest(
        result,
        'request.world.progression.cottage-check',
        'liu-bei',
      ).allowedActions.map((action) => action.actionTag),
    ).toEqual(['world-action.act3.confirm-first-visit-absence']);
  });

  it('only exposes physical movement when the player explicitly proposes such an action', () => {
    const state = stateAfterOpening();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.progression.player-move',
      'liu-bei',
      '我想先沿路查看，再决定是否直接去草庐。',
    );

    expect(request.allowedActions.map((action) => action.actionTag)).toContain(
      'world-action.act3.move',
    );
  });
});
