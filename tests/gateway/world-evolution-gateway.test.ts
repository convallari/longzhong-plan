import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiSceneArbitrationRequest,
  parseAiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import { createAiGatewayHandler, type AiGatewayProvider } from '../../apps/ai-gateway/src/index';
import { ProviderFailure } from '../../apps/ai-gateway/src/provider-failure';

const requestBody = parseAiWorldEvolutionRequest({
  contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  requestId: 'request.gateway.world.1',
  chapterId: 'longzhong',
  actId: 'act3.two-visits',
  sceneId: 'scene.act3.prepare-first-visit',
  worldRevision: 0,
  simulationTimeMs: 3_000,
  turnMode: 'story_advance',
  responseExpectation: 'none',
  sceneContinuation: 'continue',
  currentAttractor: null,
  mayAdvanceAttractor: false,
  interaction: null,
  followup: {
    eligibleCharacterIds: [],
    alreadyScheduledCharacterIds: [],
    maxNewResponses: 0,
  },
  actor: {
    characterId: 'liu-bei',
    displayName: '刘备',
    locationId: 'location.act3.xinye-residence',
    persona: '温厚而有决断。',
    publicRole: '新野之主',
    baseRelationToPlayer: '主君与亲卫',
    authority: '决定求贤行程',
    values: ['求贤'],
    taboos: ['轻慢贤者'],
    speechStyle: ['温和简洁'],
    addressGuidance: '按职分称呼',
    reactionTraits: ['关键处定夺'],
    relationshipAttitude: 'receptive',
    trustToPlayer: 55,
    beliefs: [],
    knowledge: [],
    intentions: [
      {
        intentionId: 'intention.liu-bei.seek',
        summary: '准备求贤',
        urgency: 'high',
        status: 'active',
      },
    ],
    commitments: [],
    unresolvedMatters: [],
    emotionalState: '郑重',
    relevantMemories: [],
  },
  presentCharacters: [{ characterId: 'liu-bei', displayName: '刘备', publicRole: '新野之主' }],
  visibleEvents: [],
  allowedActions: [
    {
      actionTag: 'world-action.act3.observe-situation',
      kind: 'observe',
      presentation: 'stage_direction',
      completion: 'open',
      description: '观察眼前准备',
      allowedLocationIds: [],
    },
  ],
  allowedEffects: ['belief', 'knowledge', 'intention', 'commitment', 'matter', 'attitude'],
  continuityCreationIds: {
    knowledgeId: 'knowledge.liu-bei.1.1',
    intentionId: 'intention.liu-bei.1.1',
    commitmentId: 'commitment.liu-bei.1.1',
    matterId: 'matter.liu-bei.1.1',
  },
  constraints: ['不能提前见诸葛亮'],
  repairOfRequestId: null,
});

function provider(response: unknown): AiGatewayProvider {
  return {
    summarize: async () => ({}),
    arbitrateScene: async () => ({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: 'request.unused',
      basedOnRevision: 0,
      speechAct: 'action',
      responseNeed: 'none',
      sceneContinuation: 'continue',
      continuationEventId: null,
      silenceReason: 'player_action_speaks_for_itself',
      turns: [],
    }),
    evolveWorld: async () => response,
  };
}

// The route suite keeps success, validation and provider failure privacy together.
// eslint-disable-next-line max-lines-per-function
describe('world evolution gateway', () => {
  it('validates and returns a structured world proposal without logging player text', async () => {
    const logs: unknown[] = [];
    const handler = createAiGatewayHandler({
      provider: provider({
        contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
        requestId: requestBody.requestId,
        basedOnRevision: 0,
        actionTag: 'world-action.act3.observe-situation',
        resolution: { kind: 'world_action_result', status: 'success' },
        beats: [
          { kind: 'stage_direction', phase: 'action_result', text: '刘备重新核对随行礼数。' },
          { kind: 'stage_direction', phase: 'action_result', text: '他将礼单按次序放好。' },
        ],
        responseRequiredFromCharacterIds: [],
        timeAdvanceMs: 1_000,
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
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
        resolution: { kind: 'world_action_result', status: 'success' },
        beats: [{ kind: 'stage_direction', phase: 'current_scene', text: '错误事件。' }],
        responseRequiredFromCharacterIds: [],
        timeAdvanceMs: 1_000,
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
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

  it.each([
    ['access_denied', 'provider_access_denied', 502],
    ['rate_limited', 'provider_rate_limited', 503],
    ['invalid_response', 'invalid_provider_response', 502],
    ['unavailable', 'provider_unavailable', 502],
  ] as const)(
    'preserves the actionable %s provider failure category without leaking details',
    async (kind, expectedCode, expectedStatus) => {
      const logs: unknown[] = [];
      const handler = createAiGatewayHandler({
        provider: {
          summarize: async () => ({}),
          arbitrateScene: async () => ({}),
          evolveWorld: async () => {
            throw new ProviderFailure(kind, 'sensitive upstream detail');
          },
        },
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

      expect(response.status).toBe(expectedStatus);
      expect(await response.json()).toMatchObject({ error: { code: expectedCode } });
      expect(JSON.stringify(logs)).not.toContain('sensitive upstream detail');
    },
  );

  it('logs and returns bounded contract diagnostics without leaking upstream detail', async () => {
    const logs: unknown[] = [];
    const handler = createAiGatewayHandler({
      provider: {
        summarize: async () => ({}),
        arbitrateScene: async () => ({}),
        evolveWorld: async () => {
          throw new ProviderFailure('invalid_response', 'sensitive upstream detail', {
            stage: 'contract_validation',
            repairAttempted: true,
            initialIssue: 'AI world action is not allowed',
            finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-24 items',
          });
        },
      },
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

    expect(await response.json()).toMatchObject({
      error: {
        code: 'invalid_provider_response',
        diagnostic: {
          stage: 'contract_validation',
          repairAttempted: true,
          initialIssue: 'AI world action is not allowed',
          finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-24 items',
        },
      },
    });
    expect(logs).toContainEqual(
      expect.objectContaining({
        event: 'request_rejected',
        diagnostic: expect.objectContaining({ stage: 'contract_validation' }),
      }),
    );
    expect(JSON.stringify(logs)).not.toContain('sensitive upstream detail');
  });

  it('preserves a safe upstream HTTP status in the response and structured log', async () => {
    const logs: unknown[] = [];
    const diagnostic = {
      stage: 'provider_http',
      repairAttempted: false,
      initialIssue: 'Upstream HTTP status 400',
    } as const;
    const handler = createAiGatewayHandler({
      provider: {
        summarize: async () => ({}),
        arbitrateScene: async () => ({}),
        evolveWorld: async () => {
          throw new ProviderFailure('unavailable', 'sensitive upstream body', diagnostic);
        },
      },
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

    expect(await response.json()).toMatchObject({
      error: { code: 'provider_unavailable', diagnostic },
    });
    expect(logs).toContainEqual(expect.objectContaining({ diagnostic }));
    expect(JSON.stringify(logs)).not.toContain('sensitive upstream body');
  });
});

const arbitrationTriggerEvent = {
  eventId: 'event.world.1',
  actorId: 'player',
  kind: 'player_utterance',
  text: '刘备不过如此。',
} as const;

// The route case keeps its complete public candidate boundary visible in one fixture.
// eslint-disable-next-line max-lines-per-function
describe('scene arbitration gateway', () => {
  it('validates the independent arbitration route without logging player text', async () => {
    const request = parseAiSceneArbitrationRequest({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: 'request.gateway.arbitration.1',
      chapterId: 'longzhong',
      actId: 'act3.two-visits',
      sceneId: 'scene.act3.prepare-first-visit',
      worldRevision: 1,
      interactionId: 'interaction.world.1',
      triggerEvent: arbitrationTriggerEvent,
      visibleEvents: [],
      sceneObjective: '准备第一次求访',
      historyPressure: 20,
      candidates: [
        {
          characterId: 'liu-bei',
          publicRole: '新野之主',
          baseRelationToPlayer: '主君与亲卫',
          relationshipAttitude: 'neutral',
          activeIntentions: ['准备启程'],
          reactionTraits: ['及时定夺'],
          explicitlyAddressed: true,
          recentInterlocutor: false,
          sceneLead: true,
          alreadyResponded: false,
        },
        {
          characterId: 'zhang-fei',
          publicRole: '刘备义弟与主将',
          baseRelationToPlayer: '主将与亲卫',
          relationshipAttitude: 'neutral',
          activeIntentions: ['护卫兄长'],
          reactionTraits: ['兄长受辱时插话'],
          explicitlyAddressed: false,
          recentInterlocutor: false,
          sceneLead: false,
          alreadyResponded: false,
        },
      ],
      repairOfRequestId: null,
    });
    const logs: unknown[] = [];
    const handler = createAiGatewayHandler({
      provider: {
        summarize: async () => ({}),
        arbitrateScene: async () => ({
          contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
          requestId: request.requestId,
          basedOnRevision: request.worldRevision,
          speechAct: 'statement',
          responseNeed: 'optional',
          sceneContinuation: 'may',
          continuationEventId: null,
          silenceReason: null,
          turns: [
            { actorId: 'zhang-fei', role: 'interjector', reason: 'protective_reaction' },
            { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
          ],
        }),
        evolveWorld: async () => ({}),
      },
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
      logSink: { write: (event) => logs.push(event) },
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/scene-arbitration', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(request),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      turns: [{ actorId: 'zhang-fei' }, { actorId: 'liu-bei' }],
    });
    expect(JSON.stringify(logs)).not.toContain('刘备不过如此');
    expect(logs).toContainEqual(expect.objectContaining({ route: 'arbitration' }));
  });
});
