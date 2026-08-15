import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';

function request() {
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: 'request.world.screenplay.1',
    chapterId: 'longzhong',
    actId: 'act3.two-visits',
    sceneId: 'scene.act3.first-visit-road',
    worldRevision: 4,
    simulationTimeMs: 4_000,
    turnMode: 'story_advance',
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
  });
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
    relationshipAttitudeUpdate: null,
    emotionalState: '郑重',
    destinationLocationId: 'location.act3.cottage-exterior',
    completedActionTag: 'world-action.act3.advance-story',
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
  it('keeps ambient voices typed and rejects oversized stage prose', () => {
    const candidate = response();
    expect(() =>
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
      }),
    ).toThrow(/keys|unknown fields/i);
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '长'.repeat(181),
          },
        ],
      }),
    ).toThrow(/text|long/i);
  });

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
  it('accepts only a short optional delivery note on dialogue beats', () => {
    const candidate = response();
    expect(candidate.beats.find((beat) => beat.kind === 'dialogue')).toMatchObject({
      delivery: '压低声音',
    });
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'dialogue'
            ? { ...beat, delivery: '这是一段超过十六个汉字的冗长动作状态备注' }
            : beat,
        ),
      }),
    ).toThrow(/delivery|long/i);
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...candidate,
        beats: candidate.beats.map((beat) =>
          beat.kind === 'stage_direction' ? { ...beat, delivery: '沉声' } : beat,
        ),
      }),
    ).toThrow(/keys|unknown fields/i);
  });

  it('keeps delivery visible to later AI turns without rewriting the dialogue', () => {
    const base = request();
    const parsed = parseAiWorldEvolutionRequest({
      ...base,
      visibleEvents: [
        {
          eventId: 'event.world.dialogue-delivery',
          actorId: 'liu-bei',
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: 'liu-bei',
              addressedCharacterIds: [],
              delivery: '沉声',
              text: '此事还需从长计议。',
            },
          ],
        },
      ],
    });

    expect(parsed.visibleEvents[0]?.beats[0]).toMatchObject({
      kind: 'dialogue',
      delivery: '沉声',
      text: '此事还需从长计议。',
    });
  });
});
