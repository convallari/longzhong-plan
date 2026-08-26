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
  turnMode: 'player_reply',
  responseExpectation: 'optional',
  sceneContinuation: 'hold',
  currentAttractor: null,
  mayAdvanceAttractor: false,
  interaction: {
    interactionId: 'interaction.world.1',
    rootEventId: 'event.world.1',
    role: 'primary',
    reason: 'addressed',
  },
  followup: {
    eligibleCharacterIds: ['zhang-fei'],
    alreadyScheduledCharacterIds: [],
    maxNewResponses: 1,
  },
  actor: {
    characterId: 'liu-bei',
    displayName: '刘备',
    locationId: 'location.xinye-residence',
    persona: '以诚待人，关键处会定夺。',
    addressGuidance: '按主从职分称呼。',
    publicRole: '新野之主',
    baseRelationToPlayer: '主君与亲卫',
    authority: '决定求贤行程',
    relationshipAttitude: 'neutral',
    trustToPlayer: 55,
    values: ['求贤诚意', '承担决策代价'],
    taboos: ['无原则迎合'],
    speechStyle: ['温和简洁，结论明确'],
    reactionTraits: ['行程紧迫时结束闲谈'],
    beliefs: [],
    knowledge: [],
    intentions: [
      {
        intentionId: 'intention.liu-bei.seek-kongming',
        summary: '准备亲往隆中求贤',
        urgency: 'high',
        status: 'active',
      },
    ],
    commitments: [],
    unresolvedMatters: [],
    emotionalState: '郑重',
    relevantMemories: [],
  },
  presentCharacters: [
    { characterId: 'liu-bei', displayName: '刘备', publicRole: '新野之主' },
    { characterId: 'zhang-fei', displayName: '张飞', publicRole: '刘备义弟与主将' },
  ],
  visibleEvents: [],
  allowedActions: [
    {
      actionTag: 'world-action.act3.prepare-first-visit',
      kind: 'speak',
      presentation: 'dialogue',
      completion: 'open',
      description: '安排第一次拜访隆中',
      allowedLocationIds: ['location.xinye-residence'],
    },
  ],
  allowedEffects: ['trust_evidence', 'belief', 'intention', 'attitude'],
  continuityCreationIds: {
    knowledgeId: null,
    intentionId: 'intention.liu-bei.1.1',
    commitmentId: null,
    matterId: null,
  },
  constraints: ['不能声称已经见到诸葛亮'],
  playerInput: '我去检查车马和礼物。',
  repairOfRequestId: null,
});

describe('AI world evolution contract', () => {
  it('preserves the complete actor profile and public scene presence', () => {
    expect(request.actor).toMatchObject({
      values: ['求贤诚意', '承担决策代价'],
      taboos: ['无原则迎合'],
      speechStyle: ['温和简洁，结论明确'],
      reactionTraits: ['行程紧迫时结束闲谈'],
    });
    expect(request.presentCharacters).toEqual([
      { characterId: 'liu-bei', displayName: '刘备', publicRole: '新野之主' },
      { characterId: 'zhang-fei', displayName: '张飞', publicRole: '刘备义弟与主将' },
    ]);
    expect(request.followup).toEqual({
      eligibleCharacterIds: ['zhang-fei'],
      alreadyScheduledCharacterIds: [],
      maxNewResponses: 1,
    });
    expect(request.sceneContinuation).toBe('hold');
    expect(request.continuityCreationIds.intentionId).toBe('intention.liu-bei.1.1');
  });

  it('requires one of the structural scene-continuation modes', () => {
    expect(parseAiWorldEvolutionRequest({ ...request, sceneContinuation: 'may' })).toMatchObject({
      sceneContinuation: 'may',
    });
    expect(() =>
      parseAiWorldEvolutionRequest({ ...request, sceneContinuation: 'always_advance' }),
    ).toThrow(/sceneContinuation/i);
  });

  it('rejects duplicate, secret-bearing, or identity-conflicting public presence', () => {
    expect(() =>
      parseAiWorldEvolutionRequest({
        ...request,
        presentCharacters: [request.presentCharacters[0], request.presentCharacters[0]],
      }),
    ).toThrow(/duplicate/i);
    expect(() =>
      parseAiWorldEvolutionRequest({
        ...request,
        presentCharacters: [
          { ...request.presentCharacters[0], intentions: ['不能公开'] },
          request.presentCharacters[1],
        ],
      }),
    ).toThrow(/unknown fields/i);
    expect(() =>
      parseAiWorldEvolutionRequest({
        ...request,
        presentCharacters: [
          { ...request.presentCharacters[0], publicRole: '错误身份' },
          request.presentCharacters[1],
        ],
      }),
    ).toThrow(/identity/i);
  });
});

describe('AI world evolution response contract', () => {
  it('accepts a revision-bound proposal and derives trust locally', () => {
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: 0,
      actionTag: 'world-action.act3.prepare-first-visit',
      resolution: { kind: 'scene_response', status: 'success' },
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'liu-bei',
          addressedCharacterIds: [],
          text: '你先核对车马与礼物。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '刘备把礼单交到你手中。' },
      ],
      timeAdvanceMs: 2_000,
      evidence: [{ kind: 'kept_promise', summary: '主动把准备落到行动' }],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toEqual(response);
    expect(JSON.stringify(response)).not.toContain('trustDelta');
  });
});

const baseResponse = {
  contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  requestId: request.requestId,
  basedOnRevision: 0,
  actionTag: 'world-action.act3.prepare-first-visit',
  resolution: { kind: 'scene_response', status: 'success' },
  beats: [
    {
      kind: 'dialogue',
      phase: 'current_scene',
      speakerId: 'liu-bei',
      addressedCharacterIds: [],
      text: '今日安排启程。',
    },
    { kind: 'stage_direction', phase: 'current_scene', text: '刘备检查礼单。' },
  ],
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
  nextDecisionInMs: 1_000,
};

// Presentation cases intentionally share one canonical request/response fixture.
// eslint-disable-next-line max-lines-per-function
describe('AI world presentation boundaries', () => {
  it('preserves the declared order of screenplay beats and rejects the former two-string shape', () => {
    const segmented = parseAiWorldEvolutionResponse({
      ...baseResponse,
      beats: [
        { kind: 'stage_direction', phase: 'current_scene', text: '一行人行至卧龙岗下。' },
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'liu-bei',
          addressedCharacterIds: [],
          text: '前面想来便是卧龙岗了。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '刘备勒马，示意众人缓行。' },
      ],
    });

    expect(segmented.beats.map((beat) => beat.kind)).toEqual([
      'stage_direction',
      'dialogue',
      'stage_direction',
    ]);
    const legacyResponse = { ...baseResponse } as Record<string, unknown>;
    delete legacyResponse.beats;
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...legacyResponse,
        publicText: '旧公开文本',
        observableAction: null,
      }),
    ).toThrow(/beats|keys|unknown fields/i);
  });

  it('keeps action semantics separate from the public presentation voice', () => {
    const actorAction = parseAiWorldEvolutionRequest({
      ...request,
      allowedActions: [
        {
          ...request.allowedActions[0],
          kind: 'act',
          presentation: 'dialogue',
        },
      ],
    });

    expect(actorAction.allowedActions[0]).toMatchObject({
      kind: 'act',
      presentation: 'dialogue',
    });
  });

  it('keeps a character quotation in its own typed fragment within a narrated action', () => {
    const narrationRequest = parseAiWorldEvolutionRequest({
      ...request,
      allowedActions: [
        {
          ...request.allowedActions[0],
          kind: 'act',
          presentation: 'stage_direction',
          requiredFollowupCharacterIds: undefined,
          interactionObligationKind: undefined,
        },
      ],
    });
    const response = parseAiWorldEvolutionResponse({
      ...baseResponse,
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '次日清晨，一行人从新野出发。',
        },
        {
          kind: 'dialogue',
          phase: 'action_result',
          speakerId: 'liu-bei',
          addressedCharacterIds: ['zhang-fei'],
          text: '前面想来便是卧龙岗了。',
        },
        { kind: 'stage_direction', phase: 'action_result', text: '刘备勒马，示意众人缓行。' },
      ],
      responseRequiredFromCharacterIds: [],
      interactionObligationKind: null,
    });

    expect(assertAiWorldEvolutionResponseMatchesRequest(narrationRequest, response)).toBe(response);
  });

  it('rejects speech-bound effects when no actor-utterance fragment exists', () => {
    const narrationRequest = parseAiWorldEvolutionRequest({
      ...request,
      allowedActions: [
        {
          ...request.allowedActions[0],
          presentation: 'stage_direction',
          requiredFollowupCharacterIds: undefined,
          interactionObligationKind: undefined,
        },
      ],
    });
    const response = parseAiWorldEvolutionResponse({
      ...baseResponse,
      beats: [{ kind: 'stage_direction', phase: 'current_scene', text: '一行人继续前行。' }],
      responseRequiredFromCharacterIds: ['zhang-fei'],
      interactionObligationKind: 'answer',
    });

    expect(() => assertAiWorldEvolutionResponseMatchesRequest(narrationRequest, response)).toThrow(
      /dialogue beat/i,
    );
  });
});

const handoffResponse = {
  ...baseResponse,
  beats: [
    {
      kind: 'dialogue',
      phase: 'current_scene',
      speakerId: 'liu-bei',
      addressedCharacterIds: ['zhang-fei'],
      text: '翼德，你方才看见山路上的来人了吗？',
    },
    { kind: 'stage_direction', phase: 'current_scene', text: '刘备转向张飞，等他回答。' },
  ],
  responseRequiredFromCharacterIds: ['zhang-fei'],
  interactionObligationKind: 'answer',
  emotionalState: '询问',
};

describe('AI world proposal boundaries', () => {
  it('accepts an explicit reply handoff to an addressed present character', () => {
    const response = parseAiWorldEvolutionResponse(handoffResponse);
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toEqual(response);
  });

  it('rejects a handoff without a matching addressed character or remaining capacity', () => {
    const withoutAddress = parseAiWorldEvolutionResponse({
      ...handoffResponse,
      beats: handoffResponse.beats.map((beat) =>
        beat.kind === 'dialogue' ? { ...beat, addressedCharacterIds: [] } : beat,
      ),
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, withoutAddress)).toThrow(
      /addressed/i,
    );

    const wrongTarget = parseAiWorldEvolutionResponse({
      ...handoffResponse,
      responseRequiredFromCharacterIds: ['liu-bei'],
      beats: handoffResponse.beats.map((beat) =>
        beat.kind === 'dialogue' ? { ...beat, addressedCharacterIds: ['liu-bei'] } : beat,
      ),
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, wrongTarget)).toThrow(
      /followup/i,
    );

    const response = parseAiWorldEvolutionResponse(handoffResponse);
    const noCapacity = { ...request, followup: { ...request.followup, maxNewResponses: 0 } };
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(noCapacity, response)).toThrow(
      /followup/i,
    );
  });
});

describe('AI world player-facing proposal boundaries', () => {
  it('allows an addressed remark that does not require a reply', () => {
    const response = parseAiWorldEvolutionResponse({
      ...handoffResponse,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'liu-bei',
          addressedCharacterIds: ['zhang-fei'],
          text: '翼德，我只是在陈述方才所见，不必作答。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '刘备继续查看山路。' },
      ],
      responseRequiredFromCharacterIds: [],
      interactionObligationKind: null,
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toBeTruthy();
  });

  it('binds a declared player wait to dialogue that explicitly addresses the player', () => {
    const waiting = parseAiWorldEvolutionResponse({
      ...baseResponse,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'liu-bei',
          addressedCharacterIds: ['player'],
          text: '此事要你当面答我。',
        },
      ],
      playerResponseExpectation: 'requested',
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, waiting)).toBe(waiting);

    const continuedAfterWait = parseAiWorldEvolutionResponse({
      ...waiting,
      beats: [
        ...waiting.beats,
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text: '刘备没有等亲卫回答，便转身继续赶路。',
        },
      ],
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, continuedAfterWait)).toThrow(
      /player response|last beat|wait/i,
    );

    const notAddressed = parseAiWorldEvolutionResponse({
      ...baseResponse,
      playerResponseExpectation: 'requested',
    });
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, notAddressed)).toThrow(
      /player response|address/i,
    );
  });
});

describe('AI world request binding', () => {
  it.each([
    [{ ...baseResponse, basedOnRevision: 1 }, /revision/i],
    [{ ...baseResponse, actionTag: 'world-action.act3.meet-kongming' }, /allowed/i],
    [
      {
        ...baseResponse,
        beats: baseResponse.beats.map((beat) =>
          beat.kind === 'dialogue' ? { ...beat, addressedCharacterIds: ['not-present'] } : beat,
        ),
      },
      /not present/i,
    ],
  ])('rejects a response outside its request boundary', (candidate, expected) => {
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(
        request,
        parseAiWorldEvolutionResponse(candidate),
      ),
    ).toThrow(expected);
  });
});

describe('AI world reference versus presence', () => {
  it('permits mentioning an absent person but rejects addressing them', () => {
    const mention = parseAiWorldEvolutionResponse({
      ...baseResponse,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'liu-bei',
          addressedCharacterIds: [],
          text: '我曾听人提起黄承彦，却不知他此刻身在何处。',
        },
      ],
    });
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, mention).beats[0]?.text).toContain(
      '黄承彦',
    );
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(
        request,
        parseAiWorldEvolutionResponse({
          ...baseResponse,
          beats: baseResponse.beats.map((beat) =>
            beat.kind === 'dialogue'
              ? { ...beat, addressedCharacterIds: ['huang-chengyan'] }
              : beat,
          ),
        }),
      ),
    ).toThrow(/not present/i);
  });
});
