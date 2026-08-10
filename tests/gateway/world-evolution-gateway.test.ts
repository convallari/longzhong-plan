import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  createAiGatewayHandler,
  type AiGatewayProvider,
} from '../../apps/ai-gateway/src/index';

const requestBody = parseAiWorldEvolutionRequest({
  contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  requestId: 'request.gateway.world.1',
  chapterId: 'longzhong',
  actId: 'act3.two-visits',
  sceneId: 'scene.act3.prepare-first-visit',
  worldRevision: 0,
  simulationTimeMs: 3_000,
  actor: {
    characterId: 'liu-bei',
    locationId: 'location.act3.xinye-residence',
    persona: '温厚而有决断。',
    trustToPlayer: 55,
    beliefs: [],
    goals: ['准备求贤'],
    emotionalState: '郑重',
    relevantMemories: [],
  },
  visibleEvents: [],
  allowedActions: [
    {
      actionTag: 'world-action.act3.observe-situation',
      kind: 'observe',
      description: '观察眼前准备',
      allowedLocationIds: [],
    },
  ],
  constraints: ['不能提前见诸葛亮'],
  repairOfRequestId: null,
});

function provider(response: unknown): AiGatewayProvider {
  return {
    classifyInteraction: async () => ({}),
    generateDialogue: async () => ({}),
    evolveWorld: async () => response,
  };
}

describe('world evolution gateway', () => {
  it('validates and returns a structured world proposal without logging player text', async () => {
    const logs: unknown[] = [];
    const handler = createAiGatewayHandler({
      provider: provider({
        contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
        requestId: requestBody.requestId,
        basedOnRevision: 0,
        actionTag: 'world-action.act3.observe-situation',
        publicText: '刘备重新核对随行礼数。',
        observableAction: '他将礼单按次序放好。',
        addressedCharacterIds: [],
        timeAdvanceMs: 1_000,
        evidence: [],
        beliefUpdates: [],
        goalUpdate: null,
        emotionalState: '郑重',
        destinationLocationId: null,
        nextDecisionInMs: 5_000,
      }),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
      logSink: { write: (event) => logs.push(event) },
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/world-evolution', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(requestBody),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      requestId: requestBody.requestId,
      basedOnRevision: 0,
    });
    expect(JSON.stringify(logs)).not.toContain('准备求贤');
  });

  it('rejects a provider response for a hidden action', async () => {
    const handler = createAiGatewayHandler({
      provider: provider({
        contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
        requestId: requestBody.requestId,
        basedOnRevision: 0,
        actionTag: 'world-action.act3.meet-kongming',
        publicText: '错误事件。',
        observableAction: '错误事件。',
        addressedCharacterIds: [],
        timeAdvanceMs: 1_000,
        evidence: [],
        beliefUpdates: [],
        goalUpdate: null,
        emotionalState: '平静',
        destinationLocationId: null,
        nextDecisionInMs: 5_000,
      }),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/world-evolution', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(requestBody),
      }),
    );
    expect(response.status).toBe(502);
  });
});
