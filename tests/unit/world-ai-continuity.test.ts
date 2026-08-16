import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  applyAct3WorldProposal,
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  commitAct3SceneArbitration,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function continuityResponse(request: AiWorldEvolutionRequest, overrides: Record<string, unknown>) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: request.allowedActions[0]!.actionTag,
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: [],
        text: '我已听清此事。',
      },
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        text: `${request.actor.displayName}郑重看向亲卫。`,
      },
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
    completedActionTag: null,
    progressionAttractorId: null,
    nextDecisionInMs: 45_000,
    ...overrides,
  });
}

describe('compact relationship validation', () => {
  it('persists an NPC reply explicitly addressed to the player as a valid present participant', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.address-player',
      'liu-bei',
      '我不信。',
    );
    const response = continuityResponse(request, {
      actionTag: 'world-action.act3.respond-to-player',
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: ['player'],
          text: '你既有疑虑，便把缘由说清。',
        },
      ],
    });

    const result = applyAct3WorldProposal(state, request, response);

    expect(result.eventLog.at(-1)).toMatchObject({
      actorId: 'liu-bei',
      audienceCharacterIds: ['player'],
      beats: [expect.objectContaining({ addressedCharacterIds: ['player'] })],
    });
  });

  it('accepts a contextual address such as 贤弟 without changing relationship state', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.address-language',
      'liu-bei',
      '主公今日为何亲自前往？',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.respond-to-player',
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '贤弟若有疑问，可先把路上的顾虑说清。',
        },
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text: '刘备仍按主君与亲卫的职分同你交谈。',
        },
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
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    });

    const result = applyAct3WorldProposal(state, request, response);

    expect(result.eventLog.at(-1)?.beats[0]?.text).toContain('贤弟');
    expect(result.characterStates[0]?.relationshipToPlayer).toEqual(
      state.characterStates[0]?.relationshipToPlayer,
    );
  });
});

describe('knowledge creation validation', () => {
  it('rejects invented knowledge identifiers and unknown facts', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.invalid-knowledge',
      'liu-bei',
      '主公方才可曾听见这项消息？',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: request.allowedActions[0]!.actionTag,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '我只核对眼前安排。',
        },
        { kind: 'stage_direction', phase: 'current_scene', text: '刘备没有获得现场之外的消息。' },
      ],
      timeAdvanceMs: 1_000,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [
        {
          knowledgeId: request.continuityCreationIds.knowledgeId,
          factId: 'fact.secret.unknown',
          sourceKind: 'reported',
        },
      ],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(/unknown fact/i);
    expect(() =>
      applyAct3WorldProposal(
        state,
        request,
        parseAiWorldEvolutionResponse({
          ...response,
          knowledgeUpdates: [
            {
              knowledgeId: 'knowledge.invented',
              factId: Object.keys(state.facts)[0],
              sourceKind: 'reported',
            },
          ],
        }),
      ),
    ).toThrow(/reserved knowledge creation ID/i);
  });
});

describe('world scene arbitration request isolation', () => {
  it('records exact player words before asking an in-world actor to respond', () => {
    const state = createAct3WorldInitialState();
    const next = recordPlayerWorldInput(
      state,
      'command.world.player.1',
      '我先核对礼物与道路，不必急着赶路。',
    );
    expect(next.revision).toBe(1);
    expect(next.eventLog.at(-1)).toMatchObject({
      kind: 'player_utterance',
      beats: [
        {
          kind: 'player_input',
          phase: 'current_scene',
          text: '我先核对礼物与道路，不必急着赶路。',
        },
      ],
    });
    expect(next.sceneId).toBe(state.sceneId);
  });

  it('gives the arbitrator recent public context for a short follow-up', () => {
    const recorded = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.short-question',
      '那怎么办',
    );

    const arbitration = buildAct3SceneArbitrationRequest(recorded, 'request.world.short-question');
    expect(arbitration.triggerEvent.text).toBe('那怎么办');
    expect(arbitration.visibleEvents.at(-1)?.text).toBe('那怎么办');
  });
});

describe('world scene observer request isolation', () => {
  it('builds an observer-only request after independent arbitration', () => {
    const recorded = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.interjection.1',
      '刘备不过如此。',
    );
    const arbitration = buildAct3SceneArbitrationRequest(
      recorded,
      'request.world.interjection.arbitration',
    );
    const state = commitAct3SceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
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
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.interjection.zhang-fei',
      'zhang-fei',
      '刘备不过如此。',
    );

    expect(request.turnMode).toBe('observer_reaction');
    expect(request.actor.characterId).toBe('zhang-fei');
    expect(request.actor.values).toContain('兄长尊严与安全');
    expect(request.actor.reactionTraits.join('\n')).toContain('部属');
    expect(request.actor.speechStyle.length).toBeGreaterThan(1);
    expect(request.actor.knowledge).toContainEqual(
      expect.objectContaining({
        factId: 'fact.act2.xushu-recommended-kongming',
        factValue: true,
      }),
    );
    expect(request.presentCharacters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ characterId: 'liu-bei', displayName: '刘备' }),
        expect.objectContaining({ characterId: 'zhang-fei', displayName: '张飞' }),
      ]),
    );
    expect(JSON.stringify(request.presentCharacters)).not.toContain('trustToPlayer');
    expect(JSON.stringify(request.presentCharacters)).not.toContain('intentions');
    expect(
      request.allowedActions.every((action) => ['speak', 'observe', 'wait'].includes(action.kind)),
    ).toBe(true);
    expect(request.allowedEffects).not.toContain('knowledge');
    expect(JSON.stringify(request.actor)).not.toContain('liu-bei.intentions');
  });
});

describe('world scene responder context', () => {
  it('shows a later responder the earlier public response from the same beat', () => {
    const recorded = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.interjection.context',
      '刘备不过如此。',
    );
    const arbitration = buildAct3SceneArbitrationRequest(
      recorded,
      'request.world.interjection.context.arbitration',
    );
    const planned = commitAct3SceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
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
    const zhangRequest = buildAct3WorldEvolutionRequest(
      planned,
      'request.world.interjection.context.zhang-fei',
      'zhang-fei',
      '刘备不过如此。',
    );
    const afterZhang = applyAct3WorldProposal(
      planned,
      zhangRequest,
      continuityResponse(zhangRequest, {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: zhangRequest.actor.characterId,
            addressedCharacterIds: [],
            text: '休得对我兄长无礼。',
          },
          { kind: 'stage_direction', phase: 'current_scene', text: '张飞横身上前，截住话头。' },
        ],
      }),
    );
    const liuRequest = buildAct3WorldEvolutionRequest(
      afterZhang,
      'request.world.interjection.context.liu-bei',
      'liu-bei',
      '刘备不过如此。',
    );

    expect(liuRequest.visibleEvents).toContainEqual(
      expect.objectContaining({
        actorId: 'zhang-fei',
        beats: [
          expect.objectContaining({ kind: 'dialogue', text: '休得对我兄长无礼。' }),
          expect.anything(),
        ],
      }),
    );
    expect(liuRequest.constraints.join('\n')).toContain('不得覆盖前一个人物已经形成的结果');
    expect(liuRequest.constraints.join('\n')).toContain('相同称呼或句式本身不构成错误');
  });
});

describe('commitment lifecycle validation', () => {
  it('records only an explicit promise and resolves it with the later event', () => {
    const initial = createAct3WorldInitialState();
    const promiseRequest = buildAct3WorldEvolutionRequest(
      initial,
      'request.world.commitment.create',
      'liu-bei',
      '主公可否稍后答复？',
    );
    const promised = applyAct3WorldProposal(
      initial,
      promiseRequest,
      continuityResponse(promiseRequest, {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: promiseRequest.actor.characterId,
            addressedCharacterIds: [],
            text: '我答应你，抵达隆中前会给你答复。',
          },
        ],
        commitmentUpdates: [
          {
            commitmentId: 'commitment.liu-bei.1.1',
            summary: '抵达隆中前答复亲卫',
            madeToCharacterId: 'player',
            status: 'active',
          },
        ],
      }),
    );
    expect(promised.characterStates[0]?.commitments[0]).toMatchObject({
      sourceEventId: 'event.world.1',
      resolutionEventId: null,
      status: 'active',
    });

    const resolutionRequest = buildAct3WorldEvolutionRequest(
      promised,
      'request.world.commitment.resolve',
      'liu-bei',
      '主公此前答应的事，可有定论？',
    );
    const resolved = applyAct3WorldProposal(
      promised,
      resolutionRequest,
      continuityResponse(resolutionRequest, {
        commitmentUpdates: [{ targetId: 'commitment.liu-bei.1.1', status: 'fulfilled' }],
      }),
    );
    expect(resolved.characterStates[0]?.commitments[0]).toMatchObject({
      resolutionEventId: 'event.world.2',
      status: 'fulfilled',
    });
  });
});

describe('commitment voice validation', () => {
  it('recognizes explicit first-person commitment forms across character voices', () => {
    const initial = createAct3WorldInitialState();
    for (const [index, actorId, playerText, publicText] of [
      [1, 'guan-yu', '关将军可愿随行？', '关某自当随兄长同往。'],
      [2, 'zhang-fei', '张将军可愿随行？', '俺自然随哥哥同去。'],
    ] as const) {
      const request = buildAct3WorldEvolutionRequest(
        initial,
        `request.world.commitment.voice.${index}`,
        actorId,
        playerText,
      );
      expect(() =>
        applyAct3WorldProposal(
          initial,
          request,
          continuityResponse(request, {
            beats: [
              {
                kind: 'dialogue',
                phase: 'current_scene',
                speakerId: request.actor.characterId,
                addressedCharacterIds: ['liu-bei'],
                text: publicText,
              },
            ],
            commitmentUpdates: [
              {
                commitmentId: request.continuityCreationIds.commitmentId,
                summary: '随刘备同行',
                madeToCharacterId: 'liu-bei',
                status: 'active',
              },
            ],
          }),
        ),
      ).not.toThrow();
    }
  });
});

describe('invalid continuity transitions', () => {
  it('validates commitment structure without guessing from prose and rejects an unknown target', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.commitment.invalid',
      'liu-bei',
      '请主公想一想。',
    );
    const vague = continuityResponse(request, {
      commitmentUpdates: [
        {
          commitmentId: 'commitment.liu-bei.1.1',
          summary: '考虑亲卫的话',
          madeToCharacterId: 'player',
          status: 'active',
        },
      ],
    });
    expect(() => applyAct3WorldProposal(state, request, vague)).not.toThrow();

    const anotherPersonsPromise = continuityResponse(request, {
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '你既已答应此事，便照此办理。',
        },
      ],
      commitmentUpdates: [
        {
          commitmentId: request.continuityCreationIds.commitmentId,
          summary: '执行玩家答应的事',
          madeToCharacterId: 'player',
          status: 'active',
        },
      ],
    });
    expect(() => applyAct3WorldProposal(state, request, anotherPersonsPromise)).not.toThrow();

    const illegalTransition = continuityResponse(request, {
      intentionUpdates: [{ targetId: 'intention.unknown', status: 'fulfilled' }],
    });
    expect(() => applyAct3WorldProposal(state, request, illegalTransition)).toThrow(
      /invalid continuity transition/i,
    );
  });
});
