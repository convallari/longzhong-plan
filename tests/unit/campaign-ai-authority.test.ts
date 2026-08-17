import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  nextCampaignOpenSceneActor,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function interactionRequest() {
  const recorded = recordPlayerWorldInput(
    createCampaignWorldInitialState(),
    'command.campaign.ai.authority',
    '我已核过阵门，请军师判断。',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.campaign.ai.authority.arbitration',
  );
  const state = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'statement',
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'authority_duty' }],
  });
  return {
    state,
    request: buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.ai.authority.response',
      'xu-shu',
      '我已核过阵门，请军师判断。',
    ),
  };
}

function proposal(request: AiWorldEvolutionRequest, overrides: Record<string, unknown> = {}) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: 'world-action.campaign.respond-to-player',
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '这条回报尚需与旗号记录相互印证，先不要作结论。',
      },
    ],
    responseRequiredFromCharacterIds: [],
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '审慎',
    destinationLocationId: null,
    completedActionTag: null,
    progressionAttractorId: null,
    nextDecisionInMs: 45_000,
    ...overrides,
  });
}

function repeatedSpeechProposal(request: AiWorldEvolutionRequest) {
  return proposal(request, {
    nextDecisionInMs: 86_400_000,
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '你先说亲眼所见，不必急下定论。',
      },
      { kind: 'stage_direction', phase: 'current_scene', text: '徐庶转向刘备，展开阵图。' },
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['liu-bei'],
        text: '主公，待两处旗号相互印证，再定接应次序。',
      },
    ],
  });
}

// The authority matrix intentionally keeps allowed and rejected structural effects together.
// eslint-disable-next-line max-lines-per-function
describe('campaign AI open-scene authority', () => {
  it('binds each autonomous turn to one consumable opportunity and only its mapped attractor', () => {
    const state = createCampaignWorldInitialState();
    const actorId = nextCampaignOpenSceneActor(state)!;
    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.required-opportunity.first',
      actorId,
    );
    const action = request.allowedActions[0]!;
    expect(request.currentAttractor).toMatchObject({ status: 'pending', pressure: 0 });
    expect(request.mayAdvanceAttractor).toBe(false);
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.advance-current-opportunity',
        completion: 'required',
        description: expect.stringContaining('阵前核验'),
      }),
    ]);

    const completedOpportunity = applyCampaignWorldProposal(
      state,
      request,
      proposal(request, {
        actionTag: action.actionTag,
        beats: [
          {
            kind: 'stage_direction',
            phase: 'action_result',
            text: '徐庶把可复查的阵门、旗号与退路核验次序交代清楚。',
          },
        ],
        completedActionTag: action.actionTag,
        progressionAttractorId: null,
      }),
    );
    expect(completedOpportunity.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
    const reportState = SIX_ACT_WORLD_ADAPTERS.get(state.actId).advanceAfterSceneAction(
      completedOpportunity,
    );
    const reportRequest = buildCampaignWorldEvolutionRequest(
      reportState,
      'request.campaign.required-opportunity.report',
      nextCampaignOpenSceneActor(reportState)!,
    );
    const reportAction = reportRequest.allowedActions[0]!;
    expect(reportRequest.mayAdvanceAttractor).toBe(true);
    expect(reportAction.description).toContain('徐庶识破八门金锁阵');
    const incomplete = proposal(reportRequest, {
      actionTag: reportAction.actionTag,
      beats: [
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '徐庶把阵势判断与亲卫此前核验的事实相互印证。',
        },
      ],
      completedActionTag: reportAction.actionTag,
      progressionAttractorId: null,
    });
    expect(() => applyCampaignWorldProposal(reportState, reportRequest, incomplete)).toThrow(
      /mapped historical attractor/i,
    );

    const completed = applyCampaignWorldProposal(reportState, reportRequest, {
      ...incomplete,
      progressionAttractorId: reportRequest.currentAttractor!.attractorId,
    });
    expect(completed.attractors[0]).toMatchObject({ status: 'satisfied' });
  });

  it('rejects a second event for an already consumed opportunity', () => {
    const state = createCampaignWorldInitialState();
    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.required-opportunity.once',
      nextCampaignOpenSceneActor(state)!,
    );
    const completed = applyCampaignWorldProposal(
      state,
      request,
      proposal(request, {
        actionTag: request.allowedActions[0]!.actionTag,
        beats: [{ kind: 'stage_direction', phase: 'action_result', text: '徐庶完成核验。' }],
        completedActionTag: request.allowedActions[0]!.actionTag,
      }),
    );
    const repeatedRequest = buildCampaignWorldEvolutionRequest(
      completed,
      'request.campaign.required-opportunity.repeated',
      nextCampaignOpenSceneActor(completed)!,
    );

    expect(() =>
      applyCampaignWorldProposal(
        completed,
        repeatedRequest,
        proposal(repeatedRequest, {
          actionTag: repeatedRequest.allowedActions[0]!.actionTag,
          beats: [{ kind: 'stage_direction', phase: 'action_result', text: '徐庶再次核验。' }],
          completedActionTag: repeatedRequest.allowedActions[0]!.actionTag,
        }),
      ),
    ).toThrow(/already completed/i);
  });

  it('persists repeated speeches by the current actor and their combined audience', () => {
    const { state, request } = interactionRequest();
    const next = applyCampaignWorldProposal(state, request, repeatedSpeechProposal(request));

    expect(next.eventLog.at(-1)).toMatchObject({
      actorId: 'xu-shu',
      audienceCharacterIds: ['player', 'liu-bei'],
      beats: [expect.anything(), expect.anything(), expect.anything()],
    });
    expect(
      next.characterStates.find((character) => character.characterId === 'xu-shu')
        ?.nextDecisionAtMs,
    ).toBe(state.simulationTimeMs + 1_000 + 45_000);
  });

  it('does not use repeated prose as a local acceptance gate', () => {
    const state = createCampaignWorldInitialState();
    const actorId = nextCampaignOpenSceneActor(state)!;
    const firstRequest = buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.autonomous-novelty.first',
      actorId,
    );
    const repeatedBeats = [
      {
        kind: 'stage_direction' as const,
        phase: 'action_result' as const,
        text: '徐庶俯身在阵图生门旁添上旗影偏移的记号。',
      },
    ];
    const first = applyCampaignWorldProposal(
      state,
      firstRequest,
      proposal(firstRequest, {
        actionTag: firstRequest.allowedActions[0]!.actionTag,
        beats: repeatedBeats,
        completedActionTag: firstRequest.allowedActions[0]!.actionTag,
      }),
    );
    const reportState = SIX_ACT_WORLD_ADAPTERS.get(state.actId).advanceAfterSceneAction(first);
    const secondRequest = buildCampaignWorldEvolutionRequest(
      reportState,
      'request.campaign.autonomous-novelty.second',
      nextCampaignOpenSceneActor(reportState)!,
    );
    const next = applyCampaignWorldProposal(
      reportState,
      secondRequest,
      proposal(secondRequest, {
        actionTag: secondRequest.allowedActions[0]!.actionTag,
        beats: repeatedBeats,
        completedActionTag: secondRequest.allowedActions[0]!.actionTag,
        progressionAttractorId: secondRequest.currentAttractor!.attractorId,
      }),
    );
    expect(next.eventLog.at(-1)?.beats).toEqual(repeatedBeats);
  });

  it('never offers knowledge as a six-act AI effect and rejects a forged knowledge update', () => {
    const { state, request } = interactionRequest();
    expect(request.allowedEffects).not.toContain('knowledge');
    expect(request.continuityCreationIds.knowledgeId).toBeNull();

    const response = proposal(request, {
      knowledgeUpdates: [
        {
          knowledgeId: 'knowledge.xu-shu.2.1',
          factId: 'fact.act4.reader-only-longzhong-counsel',
          sourceKind: 'observed',
        },
      ],
    });
    expect(() => applyCampaignWorldProposal(state, request, response)).toThrow(
      /effect that was not allowed|campaign ai cannot create character knowledge/i,
    );
  });

  it.each([
    '军师已经判定情报提升，数值结算完毕。',
    '本次护送职责评为优秀，所有检查点均已完成。',
    '伏兵与火攻已经奏效，博望公开首胜就此成立。',
  ])(
    'treats result-like prose as display text without granting settlement authority: %s',
    (text) => {
      const { state, request } = interactionRequest();
      const response = proposal(request, {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: ['player'],
            text: '我先核对此事。',
          },
          { kind: 'stage_direction', phase: 'action_result', text },
        ],
        actionTag: 'world-action.campaign.observe-current-scene',
      });

      const next = applyCampaignWorldProposal(state, request, response);
      expect(next.eventLog.at(-1)?.beats.at(-1)?.text).toBe(text);
      expect(next.campaign).toEqual(state.campaign);
      expect(next.facts).toEqual(state.facts);
    },
  );

  it('rejects completion-based trust evidence and terminal continuity transitions', () => {
    const { state, request } = interactionRequest();
    const actor = state.characterStates.find((character) => character.characterId === 'xu-shu')!;
    const intention = actor.intentions[0]!;
    const response = proposal(request, {
      evidence: [{ kind: 'kept_promise', summary: '职责已可靠完成。' }],
      intentionUpdates: [{ targetId: intention.intentionId, status: 'fulfilled' }],
    });

    expect(() => applyCampaignWorldProposal(state, request, response)).toThrow(
      /completion-based trust evidence.*resolve continuity obligations/i,
    );
  });

  it('persists a sourced player impact into the actor state and the next AI context', () => {
    const { state, request } = interactionRequest();
    const before = state.campaign;
    const response = proposal(request, {
      beliefUpdates: [
        {
          beliefId: 'belief.xu-shu.player-report-needs-crosscheck',
          proposition: '亲卫的报告值得继续核验，但尚不足以形成结论。',
          confidence: 60,
          evidenceKind: 'supports',
        },
      ],
      evidence: [{ kind: 'considered_expression', summary: '亲卫说明了报告边界。' }],
    });

    const next = applyCampaignWorldProposal(state, request, response);
    expect(next.campaign).toEqual(before);
    expect(
      next.characterStates.find((character) => character.characterId === 'xu-shu')?.beliefs,
    ).toContainEqual(
      expect.objectContaining({ beliefId: 'belief.xu-shu.player-report-needs-crosscheck' }),
    );

    const continued = buildCampaignWorldEvolutionRequest(
      next,
      'request.campaign.ai.authority.after-player-impact',
      'xu-shu',
    );
    expect(continued.actor.beliefs).toContainEqual(
      expect.objectContaining({
        beliefId: 'belief.xu-shu.player-report-needs-crosscheck',
        proposition: '亲卫的报告值得继续核验，但尚不足以形成结论。',
      }),
    );
    expect(continued.visibleEvents).toContainEqual(
      expect.objectContaining({
        actorId: 'player',
        beats: [expect.objectContaining({ text: '我已核过阵门，请军师判断。' })],
      }),
    );
  });
});
