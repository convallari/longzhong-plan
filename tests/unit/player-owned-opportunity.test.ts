import { describe, expect, it } from 'vitest';

import { AI_SCENE_ARBITRATION_CONTRACT_VERSION } from '../../packages/contracts/src/index';
import {
  CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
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
    expect(opportunity.grounding).toMatchObject({
      observationPolicy: 'closed_until_authorized',
      establishedFacts: expect.arrayContaining([
        expect.objectContaining({ factId: 'fact.act1.light-troops-shifted' }),
        expect.objectContaining({ factId: 'fact.act1.central-banner-still' }),
      ]),
      supportedInferences: expect.arrayContaining([
        expect.objectContaining({
          inferenceId: 'inference.act1.main-force-did-not-shift',
          basisFactIds: expect.arrayContaining([
            'fact.act1.central-banner-still',
            'fact.act1.heavy-cart-tracks-still',
          ]),
        }),
      ]),
      unresolvedQuestions: expect.arrayContaining([
        expect.stringContaining('具体阵门'),
        expect.stringContaining('伏兵'),
      ]),
    });
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );
    expect(autonomous.constraints.join('\n')).toContain('玩家直接提问时，只回答当前问题所需的层次');
    expect(autonomous.constraints.join('\n')).toContain('不是逐轮复述清单');
    expect(autonomous.constraints.join('\n')).toContain('主力未随换位移动');
    expect(autonomous.constraints.join('\n')).toContain('fact.act1.central-banner-still');
    expect(autonomous.constraints.join('\n')).toContain('封闭观察边界');
    expect(autonomous.constraints.join('\n')).toContain('不得新增具体观察事实');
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
  it('does not treat a player question and the NPC answer as completion evidence', () => {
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
    expect(request.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );
  });
});
