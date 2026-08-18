import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignEvidenceAssessmentRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignEvidenceAssessment,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  nextCampaignOpenSceneActor,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function interactionRequest(
  initial = createCampaignWorldInitialState(),
  suffix = 'authority',
  playerText = '我已核过阵门，请军师判断。',
) {
  const recorded = recordPlayerWorldInput(initial, `command.campaign.ai.${suffix}`, playerText);
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    `request.campaign.ai.${suffix}.arbitration`,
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
      `request.campaign.ai.${suffix}.response`,
      'xu-shu',
      playerText,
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

function completionProposal(
  request: AiWorldEvolutionRequest,
  stageText: string,
  progressionAttractorId: string | null = null,
) {
  const action = request.allowedActions.find(
    (candidate) => candidate.actionTag === 'world-action.campaign.advance-current-opportunity',
  )!;
  const speakerIds = request.requiredSceneSpeakerIds ?? [];
  return proposal(request, {
    actionTag: action.actionTag,
    beats: [
      ...speakerIds.map((speakerId) => ({
        kind: 'dialogue' as const,
        phase: 'current_scene' as const,
        speakerId,
        addressedCharacterIds: ['player'] as const,
        text: '我会据眼前事实回应并继续处理现场。',
      })),
      { kind: 'stage_direction', phase: 'action_result', text: stageText },
    ],
    supportingActorUpdates: (request.supportingActors ?? [])
      .filter((supporting) => speakerIds.includes(supporting.actor.characterId))
      .map((supporting) => ({
        actorId: supporting.actor.characterId,
        interactionObligationResolution: null,
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
        emotionalState: supporting.actor.emotionalState,
      })),
    completedActionTag: action.actionTag,
    progressionAttractorId,
  });
}

function acceptDirectEvidence(interaction: ReturnType<typeof interactionRequest>, suffix: string) {
  const interactionId = interaction.state.activeInteraction!.interactionId;
  const responded = applyCampaignWorldProposal(
    interaction.state,
    interaction.request,
    proposal(interaction.request),
  );
  const request = buildCampaignEvidenceAssessmentRequest(
    responded,
    `request.campaign.ai.${suffix}.evidence`,
    interactionId,
  );
  return commitCampaignEvidenceAssessment(responded, request, {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    interactionId: request.interactionId,
    claims: [
      {
        category: 'observation',
        level: 'reliable',
        dutyRelevance: 'direct',
        sourceEventIds: request.subjectEventIds,
        rationale: '玩家依据现场可见事实作出与当前职责直接相关的核验。',
        remediationNeeded: false,
      },
    ],
    noClaimReason: null,
  });
}

// The authority matrix intentionally keeps allowed and rejected structural effects together.
// eslint-disable-next-line max-lines-per-function
describe('campaign AI open-scene authority', () => {
  it('binds completion to a player interaction and only its mapped attractor', () => {
    const initial = createCampaignWorldInitialState();
    const autonomous = buildCampaignWorldEvolutionRequest(
      initial,
      'request.campaign.required-opportunity.first',
      nextCampaignOpenSceneActor(initial)!,
    );
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.campaign.advance-current-opportunity',
    );
    const firstInteraction = interactionRequest(initial, 'required-opportunity.first');
    expect(firstInteraction.request.currentAttractor).toMatchObject({
      status: 'pending',
      pressure: 0,
    });
    expect(firstInteraction.request.mayAdvanceAttractor).toBe(false);
    expect(firstInteraction.request.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.campaign.advance-current-opportunity',
    );
    const completedOpportunity = acceptDirectEvidence(
      firstInteraction,
      'required-opportunity.first',
    );
    expect(completedOpportunity.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
    const reportState = SIX_ACT_WORLD_ADAPTERS.get(
      completedOpportunity.actId,
    ).advanceAfterSceneAction(completedOpportunity);
    const reportEvidenceInteraction = interactionRequest(
      reportState,
      'required-opportunity.report-evidence',
      '我把旗号、车辙和营门没有移动的事实先报给军师。',
    );
    expect(
      reportEvidenceInteraction.request.allowedActions.map((action) => action.actionTag),
    ).not.toContain('world-action.campaign.advance-current-opportunity');
    const evidencedReport = acceptDirectEvidence(
      reportEvidenceInteraction,
      'required-opportunity.report',
    );
    const reportRequest = buildCampaignWorldEvolutionRequest(
      evidencedReport,
      'request.campaign.ai.required-opportunity.report-completion',
      nextCampaignOpenSceneActor(evidencedReport)!,
    );
    expect(reportRequest.turnMode).toBe('story_advance');
    expect(reportRequest.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.advance-current-opportunity',
        completion: 'required',
      }),
    ]);
    const reportAction = reportRequest.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.campaign.advance-current-opportunity',
    )!;
    expect(reportRequest.mayAdvanceAttractor).toBe(true);
    expect(reportAction.description).toContain('徐庶识破八门金锁阵');
    const incomplete = completionProposal(
      reportRequest,
      '徐庶把阵势判断与亲卫此前核验的事实相互印证。',
    );
    expect(() => applyCampaignWorldProposal(evidencedReport, reportRequest, incomplete)).toThrow(
      /mapped historical attractor/i,
    );

    const completed = applyCampaignWorldProposal(evidencedReport, reportRequest, {
      ...incomplete,
      progressionAttractorId: reportRequest.currentAttractor!.attractorId,
    });
    expect(completed.attractors[0]).toMatchObject({ status: 'satisfied' });
  });

  it('rejects a second event for an already consumed opportunity', () => {
    const { state, request } = interactionRequest(
      createCampaignWorldInitialState(),
      'required-opportunity.once',
    );
    const completed = acceptDirectEvidence({ state, request }, 'required-opportunity.once');
    const repeatedRequest = buildCampaignWorldEvolutionRequest(
      completed,
      'request.campaign.ai.required-opportunity.repeated',
      nextCampaignOpenSceneActor(completed)!,
    );
    expect(() =>
      applyCampaignWorldProposal(
        completed,
        repeatedRequest,
        completionProposal(repeatedRequest, '徐庶再次核验。'),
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

  it('requires an authorized investigation to produce its visible result in the same beat', () => {
    const { state, request } = interactionRequest(
      createCampaignWorldInitialState(),
      'investigation-result',
      '军师再观察一下，看看哪里可以进。',
    );
    const investigationAction = request.allowedActions.find(
      (action) => action.actionTag === 'world-action.campaign.investigate-current-scene',
    )!;
    const unfinished = proposal(request, {
      actionTag: investigationAction.actionTag,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: ['player'],
          text: '我再核一遍。',
        },
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text: '徐庶沿阵前细看旗脚与车辙。',
        },
      ],
    });

    expect(() => applyCampaignWorldProposal(state, request, unfinished)).toThrow(
      /investigation.*action-result/i,
    );

    const completed = proposal(request, {
      actionTag: investigationAction.actionTag,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: ['player'],
          text: '我再核一遍。',
        },
        {
          kind: 'stage_direction',
          phase: 'current_scene',
          text: '徐庶沿阵前细看旗脚与车辙。',
        },
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '一阵风过，西侧旗脚同时偏转，显出号令来自更深处。',
        },
      ],
    });

    expect(() => applyCampaignWorldProposal(state, request, completed)).not.toThrow();
  });

  it('does not use repeated prose as a local acceptance gate', () => {
    const firstInteraction = interactionRequest(createCampaignWorldInitialState(), 'novelty.first');
    const repeatedBeats = [
      {
        kind: 'stage_direction' as const,
        phase: 'action_result' as const,
        text: '徐庶俯身在阵图生门旁添上旗影偏移的记号。',
      },
    ];
    const first = acceptDirectEvidence(firstInteraction, 'novelty.first');
    const reportState = SIX_ACT_WORLD_ADAPTERS.get(first.actId).advanceAfterSceneAction(first);
    const secondEvidenceInteraction = interactionRequest(reportState, 'novelty.second-evidence');
    const evidencedReport = acceptDirectEvidence(secondEvidenceInteraction, 'novelty.second');
    const secondRequest = buildCampaignWorldEvolutionRequest(
      evidencedReport,
      'request.campaign.ai.novelty.second-completion',
      nextCampaignOpenSceneActor(evidencedReport)!,
    );
    const next = applyCampaignWorldProposal(
      evidencedReport,
      secondRequest,
      completionProposal(
        secondRequest,
        repeatedBeats[0]!.text,
        secondRequest.currentAttractor!.attractorId,
      ),
    );
    expect(next.eventLog.at(-1)?.beats.at(-1)).toEqual(repeatedBeats[0]);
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
