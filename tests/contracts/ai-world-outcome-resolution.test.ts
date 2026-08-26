import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  AI_WORLD_OUTCOME_STATUSES,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';

function request(action: {
  readonly actionTag: string;
  readonly kind: 'speak' | 'act' | 'player_action_result';
  readonly presentation: 'dialogue' | 'stage_direction';
  readonly completion: 'open' | 'required';
}) {
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: 'request.world.outcome-resolution',
    chapterId: 'longzhong',
    actId: 'act1.xinye-trial',
    sceneId: 'scene.act1.verify-formation',
    worldRevision: 7,
    simulationTimeMs: 7_000,
    turnMode: 'player_reply',
    sceneContinuation: 'may',
    interaction: null,
    followup: {
      eligibleCharacterIds: [],
      alreadyScheduledCharacterIds: [],
      maxNewResponses: 0,
    },
    actor: {
      characterId: 'xu-shu',
      displayName: '徐庶',
      locationId: 'location.act1.xinye-field',
      publicRole: '刘备军师',
      baseRelationToPlayer: '同属刘备阵营',
      authority: '判断当前军情并提出军中行动',
      persona: '审慎而果断。',
      values: ['求实'],
      taboos: ['无据断言'],
      speechStyle: ['简洁'],
      addressGuidance: '按军中职分称呼。',
      reactionTraits: ['先核验再判断'],
      relationshipAttitude: 'neutral',
      trustToPlayer: 50,
      beliefs: [],
      knowledge: [],
      intentions: [],
      commitments: [],
      unresolvedMatters: [],
      emotionalState: '审慎',
      relevantMemories: [],
    },
    supportingActors: [],
    requiredSceneSpeakerIds: [],
    presentCharacters: [{ characterId: 'xu-shu', displayName: '徐庶', publicRole: '刘备军师' }],
    encounterableCharacters: [],
    visibleEvents: [],
    replyToEvent: null,
    responseExpectation: 'none',
    currentAttractor: {
      attractorId: 'attractor.act1.xushu-recognizes-formation',
      strength: 'elastic',
      status: 'pending',
      pressure: 0,
      label: '徐庶识阵',
      bridgeInstruction: '由可见军情形成判断。',
      invariantTags: ['xushu-keeps-authorship'],
    },
    mayAdvanceAttractor: true,
    allowedActions: [
      {
        ...action,
        description: '形成一个与当前现场一致的结果',
        allowedLocationIds: [],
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

function response(
  actionTag: string,
  resolution: { readonly kind: string; readonly status: string },
  beats: readonly Record<string, unknown>[],
) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: 'request.world.outcome-resolution',
    basedOnRevision: 7,
    actionTag,
    resolution,
    beats,
    establishedCharacterIds: [],
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '审慎',
    destinationLocationId: null,
    nextDecisionInMs: 45_000,
  });
}

describe('AI world outcome resolution', () => {
  it('accepts every declared outcome status as an AI-authored in-scene result', () => {
    const action = {
      actionTag: 'world-action.campaign.respond-to-player',
      kind: 'speak' as const,
      presentation: 'dialogue' as const,
      completion: 'open' as const,
    };
    for (const status of AI_WORLD_OUTCOME_STATUSES) {
      const candidate = response(action.actionTag, { kind: 'scene_response', status }, [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'xu-shu',
          addressedCharacterIds: ['player'],
          text: `人物在现场形成${status}结果。`,
        },
      ]);
      expect(assertAiWorldEvolutionResponseMatchesRequest(request(action), candidate)).toBe(
        candidate,
      );
    }
  });
});

describe('AI world outcome resolution', () => {
  it('accepts an in-character refusal as a complete scene response without a world result', () => {
    const action = {
      actionTag: 'world-action.campaign.respond-to-player',
      kind: 'speak' as const,
      presentation: 'dialogue' as const,
      completion: 'open' as const,
    };
    const candidate = response(action.actionTag, { kind: 'scene_response', status: 'refused' }, [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: 'xu-shu',
        addressedCharacterIds: ['player'],
        text: '此时强攻中军，所据不足，我不能赞同。',
      },
    ]);

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request(action), candidate).resolution,
    ).toEqual({ kind: 'scene_response', status: 'refused' });
  });

  it('requires a selected hard action to be one successful world action result', () => {
    const action = {
      actionTag: 'world-action.campaign.advance-current-attractor',
      kind: 'act' as const,
      presentation: 'stage_direction' as const,
      completion: 'required' as const,
    };
    const visibleResult = response(
      action.actionTag,
      { kind: 'world_action_result', status: 'success' },
      [
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '徐庶把新得军情与阵图逐一对照，终于指出阵势真正的运转关节。',
        },
      ],
    );
    const talkOnly = response(action.actionTag, { kind: 'scene_response', status: 'success' }, [
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        text: '众人仍在讨论是否进攻中军。',
      },
    ]);

    expect(assertAiWorldEvolutionResponseMatchesRequest(request(action), visibleResult)).toBe(
      visibleResult,
    );
    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request(action), talkOnly)).toThrow(
      'required action must resolve as one successful world action result',
    );
  });

  it('rejects the duplicate v12 completion and progression declarations', () => {
    expect(() =>
      parseAiWorldEvolutionResponse({
        ...response(
          'world-action.campaign.respond-to-player',
          { kind: 'scene_response', status: 'success' },
          [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: 'xu-shu',
              addressedCharacterIds: ['player'],
              text: '先核验军情。',
            },
          ],
        ),
        completedActionTag: null,
        progressionAttractorId: null,
      }),
    ).toThrow();
  });
});
