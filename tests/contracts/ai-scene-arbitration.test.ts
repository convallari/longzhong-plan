import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  parseAiSceneArbitrationRequest,
  parseAiSceneArbitrationResponse,
} from '../../packages/contracts/src/index';

const request = parseAiSceneArbitrationRequest({
  contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  requestId: 'request.arbitration.1',
  chapterId: 'longzhong',
  actId: 'act3.two-visits',
  sceneId: 'scene.act3.prepare-first-visit',
  worldRevision: 1,
  interactionId: 'interaction.world.1',
  triggerEvent: {
    eventId: 'event.world.1',
    actorId: 'player',
    kind: 'player_utterance',
    text: '刘备不过如此。',
  },
  visibleEvents: [],
  sceneObjective: '准备第一次求访',
  historyPressure: 10,
  candidates: [
    {
      characterId: 'liu-bei',
      publicRole: '新野之主',
      baseRelationToPlayer: '主君与亲卫',
      relationshipAttitude: 'neutral',
      activeIntentions: ['high：准备启程'],
      reactionTraits: ['受到冒犯时判断现场'],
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
      activeIntentions: ['high：护卫兄长'],
      reactionTraits: ['兄长受辱时有高插话倾向'],
      explicitlyAddressed: false,
      recentInterlocutor: false,
      sceneLead: false,
      alreadyResponded: false,
    },
  ],
  repairOfRequestId: null,
});

const actionRequest = parseAiSceneArbitrationRequest({
  ...request,
  requestId: 'request.arbitration.action.1',
  triggerEvent: {
    eventId: 'event.world.action.1',
    actorId: 'player',
    kind: 'player_action',
    text: '核验',
  },
});

describe('AI scene arbitration contract', () => {
  it('allows Zhang Fei to interject before the addressed Liu Bei', () => {
    const response = parseAiSceneArbitrationResponse({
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
    });
    expect(assertAiSceneArbitrationMatchesRequest(request, response)).toEqual(response);
  });

  it('allows the primary and optional interjector to be selected in either order', () => {
    const response = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [
        { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
        { actorId: 'zhang-fei', role: 'interjector', reason: 'protective_reaction' },
      ],
    });

    expect(assertAiSceneArbitrationMatchesRequest(request, response)).toEqual(response);
  });
});

describe('AI scene arbitration silence and response semantics', () => {
  it('allows silence but rejects duplicate, excessive, or unavailable responders', () => {
    expect(
      assertAiSceneArbitrationMatchesRequest(
        request,
        parseAiSceneArbitrationResponse({
          contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
          requestId: request.requestId,
          basedOnRevision: 1,
          speechAct: 'statement',
          responseNeed: 'none',
          sceneContinuation: 'continue',
          continuationEventId: null,
          silenceReason: 'no_social_response_warranted',
          turns: [],
        }),
      ).turns,
    ).toEqual([]);
    expect(() =>
      parseAiSceneArbitrationResponse({
        contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
        requestId: request.requestId,
        basedOnRevision: 1,
        speechAct: 'statement',
        responseNeed: 'optional',
        sceneContinuation: 'may',
        continuationEventId: null,
        silenceReason: null,
        turns: [
          { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
          { actorId: 'liu-bei', role: 'interjector', reason: 'recent_exchange' },
        ],
      }),
    ).toThrow(/duplicate/i);
    expect(() =>
      assertAiSceneArbitrationMatchesRequest(
        request,
        parseAiSceneArbitrationResponse({
          contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
          requestId: request.requestId,
          basedOnRevision: 1,
          speechAct: 'statement',
          responseNeed: 'optional',
          sceneContinuation: 'may',
          continuationEventId: null,
          silenceReason: null,
          turns: [{ actorId: 'guan-yu', role: 'primary', reason: 'addressed' }],
        }),
      ),
    ).toThrow(/unavailable/i);
  });

  it('rejects classifying a contextual question as not requiring an answer', () => {
    const silent = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'question',
      responseNeed: 'none',
      sceneContinuation: 'hold',
      continuationEventId: null,
      silenceReason: 'no_social_response_warranted',
      turns: [],
    });

    expect(() => assertAiSceneArbitrationMatchesRequest(request, silent)).toThrow(
      /question or request must require/i,
    );
  });
});

describe('AI scene arbitration explicit input modes', () => {
  it('treats the explicit input mode as authoritative and schedules a visible action result', () => {
    const demotedAction = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: actionRequest.requestId,
      basedOnRevision: actionRequest.worldRevision,
      speechAct: 'request',
      responseNeed: 'required',
      sceneContinuation: 'hold',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'recent_exchange' }],
    });
    expect(() => assertAiSceneArbitrationMatchesRequest(actionRequest, demotedAction)).toThrow(
      /explicit player action/i,
    );

    const silentAction = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: actionRequest.requestId,
      basedOnRevision: actionRequest.worldRevision,
      speechAct: 'action',
      responseNeed: 'none',
      sceneContinuation: 'continue',
      continuationEventId: null,
      silenceReason: 'player_action_speaks_for_itself',
      turns: [],
    });
    expect(() => assertAiSceneArbitrationMatchesRequest(actionRequest, silentAction)).toThrow(
      /visible result/i,
    );

    const visibleAction = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: actionRequest.requestId,
      basedOnRevision: actionRequest.worldRevision,
      speechAct: 'action',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'recent_exchange' }],
    });
    expect(assertAiSceneArbitrationMatchesRequest(actionRequest, visibleAction)).toBe(
      visibleAction,
    );

    expect(() =>
      assertAiSceneArbitrationMatchesRequest(request, {
        ...visibleAction,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
      }),
    ).toThrow(/explicit player speech/i);
  });
});
