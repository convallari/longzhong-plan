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
  triggerEvent: { eventId: 'event.world.1', actorId: 'player', text: '刘备不过如此。' },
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

describe('AI scene arbitration contract', () => {
  it('allows Zhang Fei to interject before the addressed Liu Bei', () => {
    const response = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'statement',
      playerNeedsOrientation: false,
      contributionPotential: true,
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
      playerNeedsOrientation: false,
      contributionPotential: true,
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
          speechAct: 'action',
          playerNeedsOrientation: false,
          contributionPotential: true,
          responseNeed: 'none',
          sceneContinuation: 'continue',
          continuationEventId: null,
          silenceReason: 'player_action_speaks_for_itself',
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
        playerNeedsOrientation: false,
        contributionPotential: true,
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
          playerNeedsOrientation: false,
          contributionPotential: true,
          responseNeed: 'optional',
          sceneContinuation: 'may',
          continuationEventId: null,
          silenceReason: null,
          turns: [{ actorId: 'guan-yu', role: 'primary', reason: 'addressed' }],
        }),
      ),
    ).toThrow(/unavailable/i);
  });
});

describe('AI scene arbitration understanding semantics', () => {
  it('rejects classifying a contextual question as not requiring an answer', () => {
    const silent = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'question',
      playerNeedsOrientation: false,
      contributionPotential: false,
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

  it('requires a responder when the player needs orientation without forcing scene hold', () => {
    const oriented = parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: 'unclear',
      playerNeedsOrientation: true,
      contributionPotential: false,
      responseNeed: 'required',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'recent_exchange' }],
    });

    expect(assertAiSceneArbitrationMatchesRequest(request, oriented)).toEqual(oriented);
    expect(() =>
      assertAiSceneArbitrationMatchesRequest(request, {
        ...oriented,
        responseNeed: 'none',
        turns: [],
        silenceReason: 'no_social_response_warranted',
      }),
    ).toThrow(/orientation must require/i);
  });
});
