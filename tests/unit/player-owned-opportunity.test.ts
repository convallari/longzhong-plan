import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  parseWorldState,
  stableId,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
  CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
  campaignActions,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  campaignPlayerInactivityCount,
  currentCampaignHook,
  nextCampaignOpenSceneActor,
  recordCampaignPlayerInactivity,
  recordCampaignPlayerInput,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function waitingForPlayerState() {
  const initial = createCampaignWorldInitialState();
  const requestedByCharacterId = stableId.character('xu-shu');
  const sourceEventId = stableId.domainEvent('event.player-owned.waiting');
  return parseWorldState({
    ...initial,
    revision: 1,
    eventLog: [
      {
        eventId: sourceEventId,
        revision: 1,
        occurredAtMs: 1_000,
        kind: 'npc_utterance',
        visibility: 'character_experience',
        actorId: requestedByCharacterId,
        audienceCharacterIds: ['player'],
        actionTag: 'world-action.campaign.request-player-response',
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: requestedByCharacterId,
            addressedCharacterIds: ['player'],
            text: '你如何看这番换位？',
          },
        ],
        sceneContext: {
          actId: initial.actId,
          sceneId: initial.sceneId,
          locationId: initial.playerState.locationId,
        },
        destinationLocationId: null,
        establishedCharacterIds: [],
        interactionId: null,
        rootEventId: null,
        turnRole: 'autonomous',
      },
    ],
    campaign: {
      ...initial.campaign,
      pendingPlayerResponse: {
        requestedByCharacterId,
        sourceEventId,
        expectation: 'requested',
        opportunityId: currentCampaignHook(initial)!.hookId,
        dutyId: null,
        ownership: 'player_owned',
      },
    },
  });
}

describe('player-owned campaign hook', () => {
  it('keeps the first judgment open and supplies evidence boundaries without a fixed task', () => {
    const state = createCampaignWorldInitialState();
    const hook = currentCampaignHook(state)!;
    const autonomous = buildCampaignWorldEvolutionRequest(
      state,
      'request.player-owned.autonomous',
      nextCampaignOpenSceneActor(state)!,
    );

    expect(hook.participation).toBe('player_owned');
    expect(hook.premise).toEqual(
      expect.arrayContaining([
        expect.stringContaining('轻兵'),
        expect.stringContaining('中军大旗'),
        expect.stringContaining('粮车重辙'),
      ]),
    );
    expect(hook).not.toHaveProperty('title');
    expect(hook).not.toHaveProperty('objective');
    expect(hook.grounding).toMatchObject({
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
      CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
    );
    expect(autonomous.allowedActions.map((action) => action.actionTag)).not.toContain(
      CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
    );
    expect(autonomous.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
        kind: 'speak',
        presentation: 'dialogue',
        requiredFollowupCharacterIds: [],
        interactionObligationKind: null,
      }),
    ]);
    expect(autonomous.allowedActions[0]?.description).toContain(
      '只邀请亲卫现在表达或行动，不把未记录行为写成其过去经历',
    );
    expect(autonomous.constraints.join('\n')).toContain('玩家直接提问时，只回答当前问题所需的层次');
    expect(autonomous.constraints.join('\n')).toContain('不是逐轮复述清单');
    expect(autonomous.constraints.join('\n')).toContain('主力未随换位移动');
    expect(autonomous.constraints.join('\n')).toContain('封闭观察边界');
    expect(autonomous.constraints.join('\n')).toContain('不得新增具体观察事实');
  });
});

describe('player-owned inactivity handoff', () => {
  it('does not call ordinary player absence an unanswered NPC request', () => {
    const initial = createCampaignWorldInitialState();
    const hook = currentCampaignHook(initial)!;
    const afterDelay = recordCampaignPlayerInactivity(initial);

    expect(afterDelay).toBe(initial);
    expect(campaignPlayerInactivityCount(afterDelay, hook)).toBe(0);
  });

  it('requires one compact NPC takeover after the first inactivity event', () => {
    const initial = waitingForPlayerState();
    const hook = currentCampaignHook(initial)!;
    const firstInactive = recordCampaignPlayerInactivity(initial);
    const firstRequest = buildCampaignWorldEvolutionRequest(
      firstInactive,
      'request.player-owned.inactivity.first',
      nextCampaignOpenSceneActor(firstInactive)!,
    );

    expect(campaignPlayerInactivityCount(firstInactive, hook)).toBe(1);
    expect(firstRequest.allowedActions).toEqual([
      expect.objectContaining({ actionTag: CAMPAIGN_RESOLVE_HOOK_ACTION_TAG }),
    ]);
    const approvedSpeakerIds = [
      firstRequest.actor.characterId,
      ...(firstRequest.supportingActors ?? []).map((item) => item.actor.characterId),
    ];
    const presentCharacterIds = firstRequest.presentCharacters.map((item) => item.characterId);
    expect(approvedSpeakerIds).toHaveLength(presentCharacterIds.length);
    expect(approvedSpeakerIds).toEqual(expect.arrayContaining(presentCharacterIds));
    expect(firstRequest.constraints.join('\n')).toContain('同一次响应中接管并推进');
    expect(firstRequest.constraints.join('\n')).toContain('三至五项公共节拍');
    expect(firstInactive.campaign.actionEvidence).toEqual(initial.campaign.actionEvidence);
    expect(firstInactive.campaign.metrics).toEqual(initial.campaign.metrics);
  });

  it('starts a fresh inactivity sequence after any new player input', () => {
    const initial = waitingForPlayerState();
    const hook = currentCampaignHook(initial)!;
    const firstInactive = recordCampaignPlayerInactivity(initial);
    const playerReturned = recordCampaignPlayerInput(
      firstInactive,
      'command.player-owned.returned',
      '我还在，先说说我看到的。',
    );

    expect(campaignPlayerInactivityCount(playerReturned, hook)).toBe(0);
  });
});

describe('player-owned held reply', () => {
  it('does not offer hook resolution while arbitration keeps the scene on the question', () => {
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
      CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
    );
    expect(request.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.campaign.respond-to-player',
    ]);
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        kind: 'speak',
        presentation: 'dialogue',
        completion: 'required',
        description: expect.stringContaining('不得重新建立玩家等待'),
      }),
    ]);
  });
});

describe('player-owned reply closure', () => {
  it('closes a player-owned reply before evidence even when arbitration says the scene may continue', () => {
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
      CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
    );
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.respond-to-player',
        completion: 'required',
      }),
    ]);
  });

  it('keeps open observation available for a non-player-owned scene', () => {
    const initial = createCampaignWorldInitialState();
    const ambientHook = {
      ...currentCampaignHook(initial)!,
      participation: 'ambient' as const,
    };

    const actions = campaignActions(true, false, false, ambientHook, null, false);

    expect(actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionTag: 'world-action.campaign.observe-current-scene',
          completion: 'open',
        }),
      ]),
    );
  });
});
