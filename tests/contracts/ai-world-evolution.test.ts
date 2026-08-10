import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';

const request = parseAiWorldEvolutionRequest({
  contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  requestId: 'request.world.1',
  chapterId: 'longzhong',
  actId: 'act3.two-visits',
  sceneId: 'scene.act3.prepare-first-visit',
  worldRevision: 0,
  simulationTimeMs: 0,
  actor: {
    characterId: 'liu-bei',
    locationId: 'location.xinye-residence',
    persona: '以诚待人，关键处会定夺。',
    trustToPlayer: 55,
    beliefs: [],
    goals: ['准备亲往隆中求贤'],
    emotionalState: '郑重',
    relevantMemories: [],
  },
  visibleEvents: [],
  allowedActions: [
    {
      actionTag: 'world-action.act3.prepare-first-visit',
      kind: 'act',
      description: '安排第一次拜访隆中',
      allowedLocationIds: ['location.xinye-residence'],
    },
  ],
  constraints: ['不能声称已经见到诸葛亮'],
  playerInput: '我去检查车马和礼物。',
  repairOfRequestId: null,
});

describe('AI world evolution contract', () => {
  it('accepts a revision-bound proposal and derives trust locally', () => {
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: 0,
      actionTag: 'world-action.act3.prepare-first-visit',
      publicText: '刘备点头，让你先核对车马与礼物。',
      observableAction: '他把礼单交到你手中。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [{ kind: 'kept_promise', summary: '主动把准备落到行动' }],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toEqual(response);
    expect(JSON.stringify(response)).not.toContain('trustDelta');
  });

  it('rejects stale revisions, hidden actions, and actor teleportation', () => {
    const base = {
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: 0,
      actionTag: 'world-action.act3.prepare-first-visit',
      publicText: '刘备安排启程。',
      observableAction: '他检查礼单。',
      addressedCharacterIds: [],
      timeAdvanceMs: 1_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 1_000,
    };
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(
        request,
        parseAiWorldEvolutionResponse({ ...base, basedOnRevision: 1 }),
      ),
    ).toThrow(/revision/i);
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(
        request,
        parseAiWorldEvolutionResponse({ ...base, actionTag: 'world-action.act3.meet-kongming' }),
      ),
    ).toThrow(/allowed/i);
  });
});
