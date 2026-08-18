import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  parseWorldState,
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
import { continuityResponse } from './support/world-continuity-response';

function createAnsweredQuestion() {
  const initial = createCampaignWorldInitialState();
  const recorded = recordPlayerWorldInput(
    initial,
    'command.player-owned.first-question',
    '主力究竟在哪？',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.player-owned.first-question.arbitration',
  );
  const interactive = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'question',
    playerNeedsOrientation: false,
    contributionPotential: false,
    responseNeed: 'required',
    sceneContinuation: 'hold',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'expertise' }],
  });
  const request = buildCampaignWorldEvolutionRequest(
    interactive,
    'request.player-owned.first-question.answer',
    'xu-shu',
    '主力究竟在哪？',
  );
  return applyCampaignWorldProposal(
    interactive,
    request,
    continuityResponse(request, {
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'xu-shu',
          addressedCharacterIds: ['player'],
          text: '眼下还不能确定主力的精确位置。',
        },
      ],
    }),
  );
}

function createOrientedConfusion() {
  const answered = createAnsweredQuestion();
  const answerEventId = answered.eventLog.at(-1)!.eventId;
  const confused = recordPlayerWorldInput(answered, 'command.player-owned.confused', '？');
  const arbitration = buildCampaignSceneArbitrationRequest(
    confused,
    'request.player-owned.confused.arbitration',
  );
  const oriented = commitCampaignSceneArbitration(confused, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'unclear',
    playerNeedsOrientation: true,
    contributionPotential: false,
    responseNeed: 'required',
    sceneContinuation: 'may',
    continuationEventId: answerEventId,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
  });
  const request = buildCampaignWorldEvolutionRequest(
    oriented,
    'request.player-owned.confused.answer',
    'xu-shu',
    '？',
  );
  return { answerEventId, arbitration, confused, oriented, request };
}

describe('player-owned campaign opportunity', () => {
  it('keeps the first judgment open and supplies one structured scene-knowledge boundary', () => {
    const state = createCampaignWorldInitialState();
    const opportunity = currentCampaignOpportunity(state)!;
    const autonomous = buildCampaignWorldEvolutionRequest(
      state,
      'request.player-owned.autonomous',
      nextCampaignOpenSceneActor(state)!,
    );

    expect(opportunity.participation).toBe('player_owned');
    expect(opportunity.arc).toBe('judgment');
    expect(opportunity.sceneKnowledge).toMatchObject({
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
        expect.stringContaining('主力的精确位置'),
        expect.stringContaining('具体阵门'),
        expect.stringContaining('伏兵'),
      ]),
    });
    expect(autonomous.sceneKnowledge).toMatchObject({
      establishedFacts: opportunity.sceneKnowledge?.establishedFacts,
      unresolvedQuestions: opportunity.sceneKnowledge?.unresolvedQuestions,
    });
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    );
    expect(autonomous.constraints.join('\n')).not.toContain('主力未随换位移动');
    expect(autonomous.constraints.join('\n')).not.toContain('fact.act1.central-banner-still');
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
      playerNeedsOrientation: false,
      contributionPotential: false,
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
    expect(request.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.campaign.respond-to-player',
    ]);
    expect(request.interaction).toMatchObject({
      speechAct: 'question',
      playerNeedsOrientation: false,
      focusEventId: interactive.activeInteraction?.triggerEventId,
    });
    expect(request.currentAttractor).toBeNull();
    expect(request.constraints.join('\n')).not.toContain('这是玩家所有现场');
  });
});

describe('player-owned orientation reply', () => {
  it('preserves the prior focus and lets an orientation response naturally continue', () => {
    const { answerEventId, arbitration, confused, oriented, request } = createOrientedConfusion();

    expect(
      arbitration.candidates.find((candidate) => candidate.characterId === 'xu-shu'),
    ).toMatchObject({ recentInterlocutor: true });
    expect(arbitration.visibleEvents.map((event) => event.eventId)).not.toContain(
      confused.activeInteraction?.triggerEventId,
    );

    expect(oriented.activeInteraction).toMatchObject({
      focusEventId: answerEventId,
      playerNeedsOrientation: true,
      sceneContinuation: 'may',
    });
    expect(parseWorldState(JSON.parse(JSON.stringify(oriented))).activeInteraction).toMatchObject({
      focusEventId: answerEventId,
      playerNeedsOrientation: true,
      contributionPotential: false,
    });
    expect(
      oriented.eventLog.find(
        (event) => event.eventId === oriented.activeInteraction?.triggerEventId,
      ),
    ).toMatchObject({ campaignEvidenceCandidate: false });
    expect(request.replyToEvent?.eventId).toBe(answerEventId);
    expect(request.interaction).toMatchObject({
      speechAct: 'unclear',
      playerNeedsOrientation: true,
      focusEventId: answerEventId,
    });
    expect(request.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.campaign.respond-to-player',
      'world-action.campaign.orient-through-current-scene',
    ]);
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
      playerNeedsOrientation: false,
      contributionPotential: false,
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
