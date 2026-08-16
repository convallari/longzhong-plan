import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '../../packages/chapter-content/src/index';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
  markActRecapFailed,
  nextCampaignMilestone,
  nextCampaignInteractionTurn,
  nextCampaignOpenSceneActor,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function milestoneResponse(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  const action = request.allowedActions[0]!;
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
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    completedActionTag: null,
    progressionAttractorId: request.currentAttractor!.attractorId,
    nextDecisionInMs: 45_000,
  };
}

function satisfyNextMilestone(state: WorldState, index: number) {
  const milestone = nextCampaignMilestone(state)!;
  const actorId = nextCampaignOpenSceneActor(state)!;
  const request = buildCampaignWorldEvolutionRequest(state, `request.milestone.${index}`, actorId);
  expect(request.allowedActions).not.toHaveLength(0);
  expect(request.currentAttractor?.attractorId).toBe(milestone.attractorId);
  expect(request.mayAdvanceAttractor).toBe(true);
  const next = applyCampaignWorldProposal(state, request, milestoneResponse(request));
  const progress = next.attractors.find((item) => item.attractorId === milestone.attractorId)!;
  const event = next.eventLog.find((item) => item.eventId === progress.satisfiedByEventId);
  expect(progress.status).toBe('satisfied');
  expect(event).toMatchObject({
    kind: 'history_anchor',
    actionTag: request.allowedActions[0]!.actionTag,
  });
  return next;
}

function satisfyCurrentAct(state: WorldState, requestOffset = 0) {
  let next = state;
  let index = requestOffset;
  while (nextCampaignMilestone(next) !== null) {
    next = satisfyNextMilestone(next, index);
    index += 1;
  }
  return next;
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
    }
  });

  it('advances narrative context without inventing player completion evidence', () => {
    const initial = createCampaignWorldInitialState();
    const adapter = SIX_ACT_WORLD_ADAPTERS.get(initial.actId);
    const advanced = adapter.advanceAfterSceneAction(initial);

    expect(advanced.sceneId).not.toBe(initial.sceneId);
    expect(advanced.campaign.metrics).toEqual(initial.campaign.metrics);
    expect(advanced.campaign.actionEvidence).toEqual([]);
    expect(advanced.campaign.actionResolutions).toEqual([]);
    expect(advanced.facts).toEqual(initial.facts);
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

  it('satisfies milestones through one accepted world event at a time across six acts', () => {
    let state = createCampaignWorldInitialState();
    let requestOffset = 1;
    const witnessedEventIds = new Set<string>();
    for (const definition of SIX_ACT_CAMPAIGN_DEFINITIONS) {
      const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
      expect(() => adapter.complete(state)).toThrow(/pending historical milestones/i);
      const before = state.eventLog.length;
      state = satisfyCurrentAct(state, requestOffset);
      const actAttractors = SIX_ACT_HISTORY_ATTRACTORS.filter(
        (item) => item.actId === definition.actId,
      );
      requestOffset += actAttractors.length;
      const milestoneEvents = state.eventLog.slice(before);
      expect(milestoneEvents).toHaveLength(actAttractors.length);
      for (const attractor of actAttractors) {
        const eventId = state.attractors.find(
          (item) => item.attractorId === attractor.attractorId,
        )!.satisfiedByEventId!;
        expect(witnessedEventIds.has(eventId)).toBe(false);
        witnessedEventIds.add(eventId);
      }
      const settled = adapter.complete(state);
      expect(settled.eventLog).toHaveLength(state.eventLog.length + 1);
      state =
        definition.ordinal === SIX_ACT_CAMPAIGN_DEFINITIONS.length
          ? settled
          : enterNextCampaignAct(markActRecapFailed(settled, settled.actId));
    }
    expect(witnessedEventIds).toHaveLength(22);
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
      mayAdvanceAttractor: true,
    });
    expect(request.playerInput).toBeUndefined();
    expect(request.actor.relevantMemories).toEqual([]);
    expect(request.visibleEvents.filter((event) => event.actorId === 'player')).toHaveLength(1);

    const response = milestoneResponse(request);
    expect(() =>
      applyCampaignWorldProposal(planned, request, {
        ...response,
        progressionAttractorId: 'attractor.act2.xushu-leaves',
      }),
    ).toThrow(/progression does not match/i);
    const next = applyCampaignWorldProposal(planned, request, response);
    expect(
      next.attractors.find((item) => item.attractorId === request.currentAttractor?.attractorId),
    ).toMatchObject({ status: 'satisfied' });
    expect(next.activeInteraction).toBeNull();
  });
});
