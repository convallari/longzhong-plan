import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  currentCampaignOpportunity,
  nextCampaignOpenSceneActor,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

describe('player-owned campaign opportunity', () => {
  it('keeps the first judgment open for the player and supplies the formation premise', () => {
    const state = createCampaignWorldInitialState();
    const opportunity = currentCampaignOpportunity(state)!;
    const autonomous = buildCampaignWorldEvolutionRequest(
      state,
      'request.player-owned.autonomous',
      nextCampaignOpenSceneActor(state)!,
    );

    expect(opportunity.participation).toBe('player_owned');
    expect(opportunity.arc).toBe('judgment');
    expect(opportunity.scenePremise).toEqual(
      expect.arrayContaining([
        expect.stringContaining('轻兵'),
        expect.stringContaining('中军大旗'),
        expect.stringContaining('粮车重辙'),
      ]),
    );
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );
    expect(autonomous.constraints.join('\n')).toContain('玩家直接提问时，只回答当前问题所需的层次');
    expect(autonomous.constraints.join('\n')).toContain('不是逐轮复述清单');
    expect(autonomous.constraints.join('\n')).toContain('主力未随换位移动');
  });
});

describe('player-owned held reply', () => {
  it('does not offer opportunity completion while arbitration keeps the scene on the player question', () => {
    const initial = createCampaignWorldInitialState();
    const recorded = recordPlayerWorldInput(
      initial,
      'command.player-owned.background-question',
      '八门是什么？',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.player-owned.background-question.arbitration',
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
      'request.player-owned.background-question.answer',
      'xu-shu',
      '八门是什么？',
    );

    expect(request.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );
  });
});

describe('player-owned campaign completion', () => {
  it('offers semantic completion only inside a real player interaction', () => {
    const initial = createCampaignWorldInitialState();
    const recorded = recordPlayerWorldInput(
      initial,
      'command.player-owned.judgment',
      '这阵中兵马为什么换位？',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.player-owned.arbitration',
    );
    const interactive = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'question',
      responseNeed: 'required',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'expertise' }],
    });
    const request = buildCampaignWorldEvolutionRequest(
      interactive,
      'request.player-owned.answer',
      'xu-shu',
      '这阵中兵马为什么换位？',
    );
    expect(request.allowedActions.map((action) => action.actionTag)).toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );

    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'xu-shu',
          addressedCharacterIds: ['player'],
          text: '换的是轻兵与小旗；中军大旗、粮车重辙和营门都未动，正是要你误判主力与门势。',
        },
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '徐庶把小旗换位与没有移动的中军标识逐一指给亲卫。',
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
      emotionalState: '确认亲卫已抓住阵势关键',
      destinationLocationId: null,
      completedActionTag: CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
      playerResponseExpectation: 'none',
    });
    const completed = applyCampaignWorldProposal(interactive, request, response);

    expect(completed.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
  });
});
