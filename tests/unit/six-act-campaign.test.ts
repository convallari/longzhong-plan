import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '../../packages/chapter-content/src/index';
import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseWorldState,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldState,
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
  nextCampaignInteractionTurn,
  nextCampaignOpenSceneActor,
  normalizeLegacyCampaignOpportunityProgress,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function opportunityResponse(
  request: AiWorldEvolutionRequest,
  progressionAttractorId: string | null,
  actionTag = 'world-action.campaign.advance-current-opportunity',
): AiWorldEvolutionResponse {
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag)!;
  const speakerIds = request.requiredSceneSpeakerIds ?? [];
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        text: '人物依据现场因果完成了这一段历史进展。',
      },
      ...speakerIds.map((speakerId) => ({
        kind: 'dialogue' as const,
        phase: 'action_result' as const,
        speakerId,
        addressedCharacterIds: [],
        text: '我会依照当前所知继续处理现场。',
      })),
    ],
    establishedCharacterIds: [],
    responseRequiredFromCharacterIds: [],
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 60_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: (request.supportingActors ?? [])
      .filter((supporting) => speakerIds.includes(supporting.actor.characterId))
      .map((supporting) => ({
        actorId: supporting.actor.characterId,
        interactionObligationResolution:
          supporting.interaction?.obligationId == null ? null : ('answered' as const),
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
        emotionalState: supporting.actor.emotionalState,
      })),
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    completedActionTag: action.completion === 'required' ? action.actionTag : null,
    progressionAttractorId,
    nextDecisionInMs: 45_000,
  };
}

function acceptPlayerContribution(state: WorldState, index: number) {
  const opportunity = SIX_ACT_WORLD_ADAPTERS.get(state.actId).currentOpportunity(state)!;
  const playerInput = '我依据眼前事实提出判断，并按职责采取行动。';
  const recorded = recordPlayerWorldInput(
    state,
    `command.opportunity.player-owned.${index}`,
    playerInput,
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    `request.opportunity.player-owned.${index}.arbitration`,
  );
  const working = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'statement',
    playerNeedsOrientation: false,
    contributionPotential: true,
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: opportunity.ownerCharacterId, role: 'primary', reason: 'authority_duty' }],
  });
  const request = buildCampaignWorldEvolutionRequest(
    working,
    `request.opportunity.${index}.response`,
    opportunity.ownerCharacterId,
    playerInput,
  );
  expect(request.allowedActions.map((action) => action.actionTag)).not.toContain(
    'world-action.campaign.advance-current-opportunity',
  );
  const openAction = request.allowedActions.find(
    (action) => action.presentation === 'stage_direction',
  )!;
  const responded = applyCampaignWorldProposal(
    working,
    request,
    opportunityResponse(request, null, openAction.actionTag),
  );
  const evidenceRequest = buildCampaignEvidenceAssessmentRequest(
    responded,
    `request.opportunity.${index}.evidence`,
    working.activeInteraction!.interactionId,
  );
  return commitCampaignEvidenceAssessment(responded, evidenceRequest, {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: evidenceRequest.requestId,
    basedOnRevision: evidenceRequest.worldRevision,
    interactionId: evidenceRequest.interactionId,
    claims: [
      {
        category: 'observation',
        level: 'reliable',
        dutyRelevance: 'direct',
        sourceEventIds: evidenceRequest.subjectEventIds,
        rationale: '玩家依据可见事实完成了与当前职责直接相关的判断和行动。',
        remediationNeeded: false,
      },
    ],
    noClaimReason: null,
  });
}

function completeCurrentOpportunity(state: WorldState, index: number) {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const opportunity = adapter.currentOpportunity(state)!;
  let working = state;
  if (opportunity.participation === 'player_owned') {
    working = acceptPlayerContribution(state, index);
    if (opportunity.completionAttractorId === undefined) {
      expect(working.campaign.completedOpportunityIds).toContain(opportunity.opportunityId);
      return adapter.advanceAfterSceneAction(working);
    }
  }
  const actorId = nextCampaignOpenSceneActor(working)!;
  const request = buildCampaignWorldEvolutionRequest(
    working,
    `request.opportunity.${index}`,
    actorId,
  );
  expect(request.allowedActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionTag: 'world-action.campaign.advance-current-opportunity',
        completion: 'required',
      }),
    ]),
  );
  expect(request.mayAdvanceAttractor).toBe(opportunity.completionAttractorId !== undefined);
  const committed = applyCampaignWorldProposal(
    working,
    request,
    opportunityResponse(request, opportunity.completionAttractorId ?? null),
  );
  expect(committed.campaign.completedOpportunityIds).toContain(opportunity.opportunityId);
  if (opportunity.completionAttractorId !== undefined) {
    expect(
      committed.attractors.find((item) => item.attractorId === opportunity.completionAttractorId),
    ).toMatchObject({ status: 'satisfied', satisfiedByEventId: expect.any(String) });
  }
  return adapter.advanceAfterSceneAction(committed);
}

describe('six-act open campaign content', () => {
  it('keeps six narrative opportunities per act without authored choices or outcomes', () => {
    expect(SIX_ACT_WORLD_ADAPTERS.list()).toHaveLength(6);
    for (const definition of SIX_ACT_CAMPAIGN_DEFINITIONS) {
      expect(definition.opportunities).toHaveLength(6);
      expect(definition).not.toHaveProperty('checkpoints');
      for (const opportunity of definition.opportunities) {
        expect(opportunity).not.toHaveProperty('choices');
        expect(opportunity).not.toHaveProperty('metric');
        expect(opportunity).not.toHaveProperty('outcome');
        expect(opportunity).not.toHaveProperty('contributionFactEffects');
      }
      expect('commitChoice' in SIX_ACT_WORLD_ADAPTERS.get(definition.actId)).toBe(false);

      if (definition.sceneHookId === undefined) {
        const mappedAttractors = definition.opportunities.flatMap((opportunity) =>
          opportunity.completionAttractorId === undefined
            ? []
            : [opportunity.completionAttractorId],
        );
        expect(mappedAttractors).toEqual(
          SIX_ACT_HISTORY_ATTRACTORS.filter(
            (attractor) => attractor.actId === definition.actId,
          ).map((attractor) => attractor.attractorId),
        );
        expect(new Set(mappedAttractors).size).toBe(mappedAttractors.length);
      }
    }
  });

  it('requires accepted player evidence while leaving authored world facts unchanged', () => {
    const initial = createCampaignWorldInitialState();
    const adapter = SIX_ACT_WORLD_ADAPTERS.get(initial.actId);
    expect(adapter.advanceAfterSceneAction(initial)).toBe(initial);
    const advanced = completeCurrentOpportunity(initial, 1);

    expect(advanced.sceneId).not.toBe(initial.sceneId);
    expect(advanced.campaign.metrics.insight).toBe(55);
    expect(advanced.campaign.actionEvidence).toHaveLength(1);
    expect(advanced.campaign.actionResolutions).toEqual([
      expect.objectContaining({ status: 'accepted' }),
    ]);
    expect(advanced.facts).toEqual(initial.facts);
  });

  it('normalizes only opportunities already crossed by an early v7 save', () => {
    const initial = createCampaignWorldInitialState();
    const opportunities = SIX_ACT_CAMPAIGN_DEFINITIONS[0]!.opportunities;
    const legacy = parseWorldState({ ...initial, sceneId: opportunities[2]!.sceneId });

    const normalized = normalizeLegacyCampaignOpportunityProgress(legacy);

    expect(normalized.campaign.completedOpportunityIds).toEqual(
      opportunities.slice(0, 2).map((opportunity) => opportunity.opportunityId),
    );
    expect(normalized.campaign.completedOpportunityIds).not.toContain(
      opportunities[2]!.opportunityId,
    );
    expect(normalized.eventLog).toEqual(legacy.eventLog);
    expect(normalized.attractors).toEqual(legacy.attractors);
  });
});

// The single-chain suite keeps the complete six-act invariant and unified turn in one matrix.
// eslint-disable-next-line max-lines-per-function
describe('six-act historical attractors', () => {
  it('retains all 22 required events with only the three confirmed hard boundaries', () => {
    expect(SIX_ACT_HISTORY_ATTRACTORS).toHaveLength(22);
    expect(
      SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.strength === 'hard').map(
        (item) => item.attractorId,
      ),
    ).toEqual([
      'attractor.act2.xushu-leaves',
      'attractor.act4.kongming-serves',
      'attractor.act6.bowang-victory',
    ]);
    expect(SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.strength === 'elastic')).toHaveLength(
      19,
    );
  });

  it('consumes all structured opportunities and their mapped milestones in non-hook acts', () => {
    let witnessedMilestoneCount = 0;
    for (const definition of SIX_ACT_CAMPAIGN_DEFINITIONS.filter(
      (candidate) => candidate.sceneHookId === undefined,
    )) {
      const adapter = SIX_ACT_WORLD_ADAPTERS.get(definition.actId);
      let state = adapter.enter(createCampaignWorldInitialState());
      expect(() => adapter.complete(state)).toThrow(/pending historical milestones/i);
      const before = state.eventLog.length;
      for (let index = 0; index < definition.opportunities.length; index += 1) {
        state = completeCurrentOpportunity(state, definition.ordinal * 10 + index);
      }
      const actAttractors = SIX_ACT_HISTORY_ATTRACTORS.filter(
        (item) => item.actId === definition.actId,
      );
      const opportunityEvents = state.eventLog
        .slice(before)
        .filter((event) => event.actionTag === 'world-action.campaign.advance-current-opportunity');
      expect(opportunityEvents).toHaveLength(
        definition.opportunities.filter(
          (opportunity) =>
            opportunity.participation !== 'player_owned' ||
            opportunity.completionAttractorId !== undefined,
        ).length,
      );
      const witnessedEventIds = new Set<string>();
      for (const attractor of actAttractors) {
        const eventId = state.attractors.find(
          (item) => item.attractorId === attractor.attractorId,
        )!.satisfiedByEventId!;
        expect(witnessedEventIds.has(eventId)).toBe(false);
        witnessedEventIds.add(eventId);
      }
      witnessedMilestoneCount += witnessedEventIds.size;
      if (definition.ordinal < SIX_ACT_CAMPAIGN_DEFINITIONS.length) {
        const settled = adapter.complete(state);
        expect(settled.eventLog).toHaveLength(state.eventLog.length + 1);
      }
    }
    expect(witnessedMilestoneCount).toBe(18);
  });

  it('lets one scene-lead turn continue after a player acknowledgement', () => {
    const initial = createCampaignWorldInitialState();
    const recorded = recordPlayerWorldInput(initial, 'command.campaign.ack', '嗯。');
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.campaign.ack.arbitration',
    );
    const planned = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'acknowledgement',
      playerNeedsOrientation: false,
      contributionPotential: false,
      responseNeed: 'none',
      sceneContinuation: 'continue',
      continuationEventId: null,
      silenceReason: 'no_social_response_warranted',
      turns: [],
    });
    const turn = nextCampaignInteractionTurn(planned)!;
    expect(turn).toMatchObject({ role: 'scene_lead', actorId: 'xu-shu' });

    const request = buildCampaignWorldEvolutionRequest(
      planned,
      'request.campaign.ack.scene-lead',
      turn.actorId,
    );
    expect(request).toMatchObject({
      turnMode: 'story_advance',
      responseExpectation: 'none',
      sceneContinuation: 'continue',
      mayAdvanceAttractor: false,
    });
    expect(request.playerInput).toBeUndefined();
    expect(request.actor.relevantMemories).toEqual([]);
    expect(request.visibleEvents.filter((event) => event.actorId === 'player')).toHaveLength(1);

    const response = opportunityResponse(request, null, request.allowedActions[0]!.actionTag);
    expect(() =>
      applyCampaignWorldProposal(planned, request, {
        ...response,
        progressionAttractorId: 'attractor.act2.xushu-leaves',
      }),
    ).toThrow(/progression does not match/i);
    const next = applyCampaignWorldProposal(planned, request, response);
    expect(next.campaign.completedOpportunityIds).not.toContain('opportunity.act1.verify-approach');
    expect(next.activeInteraction).toBeNull();
  });
});
