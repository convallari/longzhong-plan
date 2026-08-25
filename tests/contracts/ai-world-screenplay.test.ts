import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';

const REQUEST_INPUT = {
  contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  requestId: 'request.world.screenplay.1',
  chapterId: 'longzhong',
  actId: 'act3.two-visits',
  sceneId: 'scene.act3.first-visit-road',
  worldRevision: 4,
  simulationTimeMs: 4_000,
  turnMode: 'story_advance',
  responseExpectation: 'none',
  sceneContinuation: 'continue',
  currentAttractor: null,
  mayAdvanceAttractor: false,
  interaction: null,
  followup: {
    eligibleCharacterIds: ['guan-yu', 'zhang-fei'],
    alreadyScheduledCharacterIds: [],
    maxNewResponses: 1,
  },
  actor: {
    characterId: 'liu-bei',
    displayName: '刘备',
    locationId: 'location.act3.longzhong-fields',
    publicRole: '新野之主',
    baseRelationToPlayer: '主君与亲卫',
    authority: '决定求贤行程',
    persona: '温厚而有决断。',
    values: ['求贤'],
    taboos: ['轻慢贤才'],
    speechStyle: ['温和简洁'],
    addressGuidance: '按职分称呼。',
    reactionTraits: ['及时结束闲谈'],
    relationshipAttitude: 'neutral',
    trustToPlayer: 50,
    beliefs: [],
    knowledge: [],
    intentions: [],
    commitments: [],
    unresolvedMatters: [],
    emotionalState: '郑重',
    relevantMemories: [],
  },
  supportingActors: [
    {
      actor: {
        characterId: 'guan-yu',
        displayName: '关羽',
        locationId: 'location.act3.longzhong-fields',
        publicRole: '刘备义弟与主将',
        baseRelationToPlayer: '同僚',
        authority: '可就军中事务作出判断',
        persona: '沉稳持重。',
        values: ['忠义'],
        taboos: ['轻诺'],
        speechStyle: ['简洁'],
        addressGuidance: '按军中职分称呼。',
        reactionTraits: ['谨慎回应'],
        relationshipAttitude: 'neutral',
        trustToPlayer: 50,
        beliefs: [],
        knowledge: [],
        intentions: [],
        commitments: [],
        unresolvedMatters: [],
        emotionalState: '平静',
        relevantMemories: [],
      },
      interaction: null,
      allowedEffects: [],
      continuityCreationIds: {
        knowledgeId: null,
        intentionId: null,
        commitmentId: null,
        matterId: null,
      },
    },
  ],
  requiredSceneSpeakerIds: [],
  presentCharacters: [
    { characterId: 'liu-bei', displayName: '刘备', publicRole: '新野之主' },
    { characterId: 'guan-yu', displayName: '关羽', publicRole: '刘备义弟与主将' },
    { characterId: 'zhang-fei', displayName: '张飞', publicRole: '刘备义弟与主将' },
  ],
  encounterableCharacters: [],
  visibleEvents: [],
  replyToEvent: null,
  allowedActions: [
    {
      actionTag: 'world-action.act3.advance-story',
      kind: 'move',
      presentation: 'stage_direction',
      completion: 'required',
      description: '抵达“草庐外”并形成可见结果',
      allowedLocationIds: ['location.act3.cottage-exterior'],
    },
  ],
  allowedEffects: [],
  continuityCreationIds: {
    knowledgeId: null,
    intentionId: null,
    commitmentId: null,
    matterId: null,
  },
  constraints: [],
  repairOfRequestId: null,
} as const;

function request() {
  return parseAiWorldEvolutionRequest(REQUEST_INPUT);
}

function response() {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: 'request.world.screenplay.1',
    basedOnRevision: 4,
    actionTag: 'world-action.act3.advance-story',
    beats: [
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        text: '刘备谢过农人，回身接过缰绳。',
      },
      {
        kind: 'ambient_voice',
        phase: 'current_scene',
        sourceLabel: '田间农人',
        text: '南阳有隐居，高眠卧不足。',
      },
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: 'liu-bei',
        addressedCharacterIds: ['guan-yu', 'zhang-fei'],
        delivery: '压低声音',
        text: '走吧，莫要惊扰了先生。',
      },
      {
        kind: 'stage_direction',
        phase: 'action_result',
        text: '众人牵马穿过竹林，在草庐外停下。柴门半掩，屋内听不见人声。',
      },
    ],
    establishedCharacterIds: [],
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
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '郑重',
    destinationLocationId: 'location.act3.cottage-exterior',
    completedActionTag: 'world-action.act3.advance-story',
    progressionAttractorId: null,
    nextDecisionInMs: 2_000,
  });
}

describe('AI screenplay ordered beats', () => {
  it('persists one ordered semantic purpose per typed beat', () => {
    const accepted = assertAiWorldEvolutionResponseMatchesRequest(request(), response());

    expect(accepted.beats.map((beat) => beat.kind)).toEqual([
      'stage_direction',
      'ambient_voice',
      'dialogue',
      'stage_direction',
    ]);
    expect(accepted.beats[1]).toEqual({
      kind: 'ambient_voice',
      phase: 'current_scene',
      sourceLabel: '田间农人',
      text: '南阳有隐居，高眠卧不足。',
    });
    expect(accepted.beats[2]).toMatchObject({
      speakerId: 'liu-bei',
      addressedCharacterIds: ['guan-yu', 'zhang-fei'],
      delivery: '压低声音',
      text: '走吧，莫要惊扰了先生。',
    });
  });
});

describe('AI screenplay participant boundaries', () => {
  it('allows one actor to speak more than once within the same ordered turn', () => {
    const candidate = response();
    const originalDialogue = candidate.beats.find((beat) => beat.kind === 'dialogue')!;
    const repeatedSpeech = parseAiWorldEvolutionResponse({
      ...candidate,
      beats: [
        ...candidate.beats.slice(0, 3),
        {
          ...originalDialogue,
          addressedCharacterIds: ['player'],
          delivery: '略作停顿',
          text: '亲卫，你也随我上前核验。',
        },
        ...candidate.beats.slice(3),
      ],
    });

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request(), repeatedSpeech).beats.filter(
        (beat) => beat.kind === 'dialogue',
      ),
    ).toHaveLength(2);
  });

  it('allows required approved speakers to appear in either natural order', () => {
    const candidate = response();
    const required = parseAiWorldEvolutionRequest({
      ...request(),
      requiredSceneSpeakerIds: ['liu-bei', 'guan-yu'],
    });
    const supportingSpeech = parseAiWorldEvolutionResponse({
      ...candidate,
      beats: [
        ...candidate.beats.slice(0, 2),
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'guan-yu',
          addressedCharacterIds: ['liu-bei'],
          text: '兄长放心，关某自会约束军士。',
        },
        ...candidate.beats.slice(2),
      ],
      supportingActorUpdates: [
        {
          actorId: 'guan-yu',
          interactionObligationResolution: null,
          evidence: [],
          beliefUpdates: [],
          knowledgeUpdates: [],
          intentionUpdates: [],
          commitmentUpdates: [],
          matterUpdates: [],
          relationshipAttitudeUpdate: null,
          emotionalState: '平静',
        },
      ],
    });

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(required, supportingSpeech).beats.filter(
        (beat) => beat.kind === 'dialogue',
      ),
    ).toHaveLength(2);
  });
});

describe('AI screenplay participant rejections', () => {
  it('rejects a later dialogue spoken by an unapproved present character', () => {
    const candidate = response();
    const foreignSpeech = parseAiWorldEvolutionResponse({
      ...candidate,
      beats: [
        ...candidate.beats.slice(0, 3),
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'zhang-fei',
          addressedCharacterIds: ['liu-bei'],
          text: '兄长所言极是。',
        },
        ...candidate.beats.slice(3),
      ],
    });

    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request(), foreignSpeech)).toThrow(
      /speaker|approved|actor/i,
    );
  });

  it('requires every locally selected responder to speak before the micro-scene completes', () => {
    const required = parseAiWorldEvolutionRequest({
      ...request(),
      requiredSceneSpeakerIds: ['liu-bei', 'guan-yu'],
    });

    expect(() => assertAiWorldEvolutionResponseMatchesRequest(required, response())).toThrow(
      /required.*speaker|speaker.*required/i,
    );
  });

  it('treats the player as an addressable present participant without scheduling the player as an NPC followup', () => {
    const candidate = response();
    const addressedPlayer = parseAiWorldEvolutionResponse({
      ...candidate,
      beats: candidate.beats.map((beat) =>
        beat.kind === 'dialogue' ? { ...beat, addressedCharacterIds: ['player'] } : beat,
      ),
    });

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request(), addressedPlayer).beats.find(
        (beat) => beat.kind === 'dialogue',
      ),
    ).toMatchObject({ addressedCharacterIds: ['player'] });
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(
        request(),
        parseAiWorldEvolutionResponse({
          ...addressedPlayer,
          responseRequiredFromCharacterIds: ['player'],
          interactionObligationKind: 'respond',
        }),
      ),
    ).toThrow(/followup|player|eligible/i);
  });
});

describe('AI screenplay beat boundaries', () => {
  it('ignores provider scheduling values because the runtime owns decision timing', () => {
    const candidate = response();

    expect(
      parseAiWorldEvolutionResponse({ ...candidate, nextDecisionInMs: -99 }).nextDecisionInMs,
    ).toBe(45_000);
    expect(
      parseAiWorldEvolutionResponse({ ...candidate, nextDecisionInMs: 'tomorrow' })
        .nextDecisionInMs,
    ).toBe(45_000);
  });

  it('keeps ambient voices typed and treats creative length targets as prompt guidance', () => {
    const candidate = response();
    expect(
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: [
          {
            kind: 'ambient_voice',
            phase: 'current_scene',
            sourceLabel: '门内声音',
            addressedCharacterIds: ['liu-bei'],
            text: '先生不在。',
          },
        ],
      }).beats[0],
    ).toEqual({
      kind: 'ambient_voice',
      phase: 'current_scene',
      sourceLabel: '门内声音',
      text: '先生不在。',
    });
    expect(
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '长'.repeat(181),
          },
        ],
      }).beats[0]?.text,
    ).toHaveLength(181);
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: [{ kind: 'stage_direction', phase: 'current_scene', text: '长'.repeat(2_001) }],
      }),
    ).toThrow(/text|long/i);
  });

  it('accepts more than eight beats inside the storage safety ceiling', () => {
    const candidate = response();
    const beats = Array.from({ length: 12 }, (_, index) => ({
      kind: 'stage_direction' as const,
      phase: 'current_scene' as const,
      text: `现场动作${index + 1}`,
    }));

    expect(parseAiWorldEvolutionResponse({ ...candidate, beats }).beats).toHaveLength(12);
  });
});

describe('AI screenplay semantic boundaries', () => {
  it('rejects a dialogue whose structured speaker is not the current actor', () => {
    const candidate = response();
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(request(), {
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'dialogue'
            ? { ...beat, speakerId: request().presentCharacters[2]!.characterId }
            : beat,
        ),
      }),
    ).toThrow(/speaker|actor/i);
  });

  it('requires destination prose to occur in an action-result beat', () => {
    const candidate = response();
    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(request(), {
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'stage_direction' ? { ...beat, phase: 'current_scene' } : beat,
        ),
      }),
    ).toThrow(/action.result|destination|phase/i);
  });

  it('rejects the former generic segment wrapper', () => {
    const candidate = { ...response() } as Record<string, unknown>;
    Reflect.deleteProperty(candidate, 'beats');
    candidate.segments = [{ kind: 'scene_narration', text: '刘备说道：“走吧。”' }];

    expect(() => parseAiWorldEvolutionResponse(candidate)).toThrow(/beats|keys|unknown fields/i);
  });
});

describe('AI screenplay dialogue delivery', () => {
  it('keeps sixteen characters as prompt guidance and ignores surplus presentation fields', () => {
    const candidate = response();
    expect(candidate.beats.find((beat) => beat.kind === 'dialogue')).toMatchObject({
      delivery: '压低声音',
    });
    expect(
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'dialogue'
            ? { ...beat, delivery: '这是一段超过十六个汉字的冗长动作状态备注' }
            : beat,
        ),
      }).beats.find((beat) => beat.kind === 'dialogue'),
    ).toMatchObject({ delivery: '这是一段超过十六个汉字的冗长动作状态备注' });
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'dialogue' ? { ...beat, delivery: '长'.repeat(81) } : beat,
        ),
      }),
    ).toThrow(/delivery|long/i);
    expect(
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'stage_direction' ? { ...beat, delivery: '沉声' } : beat,
        ),
      }).beats.find((beat) => beat.kind === 'stage_direction'),
    ).not.toHaveProperty('delivery');
  });

  it('keeps delivery visible to later AI turns without rewriting the dialogue', () => {
    const base = request();
    const parsed = parseAiWorldEvolutionRequest({
      ...base,
      visibleEvents: [
        {
          eventId: 'event.world.dialogue-delivery',
          actorId: 'liu-bei',
          kind: 'npc_utterance',
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: 'liu-bei',
              addressedCharacterIds: [],
              delivery: '停顿片刻后压低声音向众人解释缘由',
              text: '此事还需从长计议。',
            },
          ],
        },
      ],
    });

    expect(parsed.visibleEvents[0]?.beats[0]).toMatchObject({
      kind: 'dialogue',
      delivery: '停顿片刻后压低声音向众人解释缘由',
      text: '此事还需从长计议。',
    });
  });
});
