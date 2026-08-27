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
  const action =
    request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.campaign.respond-to-player',
    ) ?? request.allowedActions[0]!;
  const required = action.completion === 'required';
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: {
      kind: required ? 'world_action_result' : 'scene_response',
      status: 'success',
    },
    beats: [
      {
        kind: 'dialogue',
        phase: required ? 'action_result' : 'current_scene',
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
    nextDecisionInMs: 25_000,
    ...overrides,
  });
}

function repeatedSpeechProposal(request: AiWorldEvolutionRequest) {
  return proposal(request, {
    nextDecisionInMs: 86_400_000,
    beats: [
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '你先说亲眼所见，不必急下定论。',
      },
      { kind: 'stage_direction', phase: 'action_result', text: '徐庶转向刘备，展开阵图。' },
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['liu-bei'],
        text: '主公，待两处旗号相互印证，再定接应次序。',
      },
    ],
  });
}

function completionProposal(request: AiWorldEvolutionRequest, stageText: string) {
  const action = request.allowedActions.find((candidate) => candidate.completion === 'required')!;
  const speakerIds = request.requiredSceneSpeakerIds ?? [];
  return proposal(request, {
    actionTag: action.actionTag,
    resolution: { kind: 'world_action_result', status: 'success' },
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
    noClaimOutcome: null,
    personalCost: null,
  });
}

function acceptNoEffect(interaction: ReturnType<typeof interactionRequest>, suffix: string) {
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
    claims: [],
    noClaimReason: '这次交流没有形成可计入当前职责的行动证据。',
    noClaimOutcome:
      request.playerInputKind === 'player_action' ? 'attempted_no_effect' : 'expression_only',
    personalCost: null,
  });
}

// The authority matrix intentionally keeps allowed and rejected structural effects together.
// eslint-disable-next-line max-lines-per-function
describe('campaign AI open-scene authority', () => {
  it('hands a resolved no-effect interaction to one required NPC action without granting credit', () => {
    const initial = createCampaignWorldInitialState();
    const interaction = interactionRequest(initial, 'no-effect-handoff', '我不知道。');
    const resolved = acceptNoEffect(interaction, 'no-effect-handoff');

    expect(resolved.campaign.actionResolutions.at(-1)).toMatchObject({
      opportunityId: 'opportunity.act1.verify-approach',
      status: 'no_effect',
      evidenceId: null,
    });
    expect(resolved.campaign.completedOpportunityIds).not.toContain(
      'opportunity.act1.verify-approach',
    );
    expect(resolved.campaign.actionEvidence).toEqual(initial.campaign.actionEvidence);
    expect(resolved.campaign.metrics).toEqual(initial.campaign.metrics);

    const takeover = buildCampaignWorldEvolutionRequest(
      resolved,
      'request.campaign.ai.no-effect-handoff.takeover',
      nextCampaignOpenSceneActor(resolved)!,
    );
    expect(takeover.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.resolve-active-hook',
        completion: 'required',
        description: expect.stringContaining('不得再次向亲卫提问'),
      }),
    ]);

    const completed = applyCampaignWorldProposal(
      resolved,
      takeover,
      completionProposal(takeover, '徐庶派出游骑试探营门，依据回报改变了进军部署。'),
    );
    expect(completed.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
    expect(completed.campaign.actionEvidence).toEqual(initial.campaign.actionEvidence);
    expect(completed.campaign.metrics).toEqual(initial.campaign.metrics);
  });

  it('answers a follow-up inside the required takeover instead of reopening the same question', () => {
    const resolved = acceptNoEffect(
      interactionRequest(createCampaignWorldInitialState(), 'follow-up-takeover', '没注意。'),
      'follow-up-takeover',
    );
    const recorded = recordPlayerWorldInput(
      resolved,
      'command.campaign.ai.follow-up-takeover.second',
      '那现在怎么办？',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.campaign.ai.follow-up-takeover.arbitration',
    );
    const interactive = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'question',
      responseNeed: 'required',
      sceneContinuation: 'hold',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'expertise' }],
    });
    const request = buildCampaignWorldEvolutionRequest(
      interactive,
      'request.campaign.ai.follow-up-takeover.response',
      'xu-shu',
      '那现在怎么办？',
    );

    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.resolve-active-hook',
        completion: 'required',
        description: expect.stringContaining('先直接回应'),
      }),
    ]);
  });

  it('binds player-owned hook resolution to evidence and validates history independently', () => {
    const initial = createCampaignWorldInitialState();
    const autonomous = buildCampaignWorldEvolutionRequest(
      initial,
      'request.campaign.required-opportunity.first',
      nextCampaignOpenSceneActor(initial)!,
    );
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.campaign.resolve-active-hook',
    );
    const firstInteraction = interactionRequest(initial, 'required-opportunity.first');
    expect(firstInteraction.request.currentAttractor).toMatchObject({
      status: 'pending',
      pressure: 0,
    });
    expect(firstInteraction.request.mayAdvanceAttractor).toBe(true);
    expect(firstInteraction.request.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.campaign.advance-current-attractor',
    );
    const completedOpportunity = acceptDirectEvidence(
      firstInteraction,
      'required-opportunity.first',
    );
    expect(completedOpportunity.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
    const afterHook = SIX_ACT_WORLD_ADAPTERS.get(
      completedOpportunity.actId,
    ).advanceAfterSceneAction(completedOpportunity);
    const reportRequest = buildCampaignWorldEvolutionRequest(
      afterHook,
      'request.campaign.ai.required-opportunity.report-completion',
      nextCampaignOpenSceneActor(afterHook)!,
    );
    expect(reportRequest.turnMode).toBe('story_advance');
    expect(reportRequest.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.advance-current-attractor',
        completion: 'required',
      }),
    ]);
    const reportAction = reportRequest.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.campaign.advance-current-attractor',
    )!;
    expect(reportRequest.mayAdvanceAttractor).toBe(true);
    expect(reportAction.description).toContain('徐庶识破八门金锁阵');
    const incomplete = proposal(reportRequest, {
      actionTag: reportAction.actionTag,
      resolution: { kind: 'scene_response', status: 'success' },
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: reportRequest.actor.characterId,
          addressedCharacterIds: ['player'],
          text: '我还在考虑当前节点。',
        },
      ],
    });
    expect(() => applyCampaignWorldProposal(afterHook, reportRequest, incomplete)).toThrow(
      /required action must resolve/i,
    );

    const completed = applyCampaignWorldProposal(
      afterHook,
      reportRequest,
      completionProposal(reportRequest, '徐庶把阵势判断与亲卫此前核验的事实相互印证。'),
    );
    expect(completed.attractors[0]).toMatchObject({ status: 'satisfied' });
  });

  it('does not offer a second resolution for an already resolved hook', () => {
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
    expect(repeatedRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.campaign.resolve-active-hook',
    );
    expect(repeatedRequest.allowedActions.map((action) => action.actionTag)).toContain(
      'world-action.campaign.advance-current-attractor',
    );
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
    ).toBe(state.simulationTimeMs + 1_000 + 25_000);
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
    const evidencedReport = SIX_ACT_WORLD_ADAPTERS.get(first.actId).advanceAfterSceneAction(first);
    const secondRequest = buildCampaignWorldEvolutionRequest(
      evidencedReport,
      'request.campaign.ai.novelty.second-completion',
      nextCampaignOpenSceneActor(evidencedReport)!,
    );
    const next = applyCampaignWorldProposal(
      evidencedReport,
      secondRequest,
      completionProposal(secondRequest, repeatedBeats[0]!.text),
    );
    const lastBeat = next.eventLog.at(-1)?.beats.at(-1);
    expect(lastBeat?.text).toBe(repeatedBeats[0]!.text);
    expect(lastBeat).toMatchObject({ depictedCharacterIds: [] });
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
        resolution: { kind: 'world_action_result', status: 'success' },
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
