import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '../../packages/chapter-content/src/index';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  campaignActions,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  nextCampaignMilestone,
  normalizeLegacyCampaignOpportunityProgress,
  recordCampaignPlayerInput,
  selectCampaignHook,
} from '../../packages/game-domain/src/index';

const PLAYER_ACTION_CHARACTER_EFFECTS = [
  'trust_evidence',
  'belief',
  'intention',
  'matter',
  'attitude',
];

function progressionResponse(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  const action = request.allowedActions.find(
    (candidate) => candidate.actionTag === CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
  )!;
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: 'world_action_result', status: 'success' },
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: [request.actor.characterId],
        text: '人物依据现场已经形成的事实，自然完成了当前历史节点。',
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
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  };
}

function actReadyForSettlement() {
  const state = createCampaignWorldInitialState();
  const definitions = SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === state.actId);
  const events = definitions.map((definition, index) => {
    const revision = index + 1;
    return {
      eventId: stableId.domainEvent(`event.hook-settlement.${revision}`),
      revision,
      occurredAtMs: revision * 1_000,
      kind: 'history_anchor' as const,
      visibility: 'character_experience' as const,
      actorId: definition.ownerCharacterId,
      audienceCharacterIds: [],
      actionTag: `world-action.test.${revision}`,
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'action_result' as const,
          depictedCharacterIds: [definition.ownerCharacterId],
          text: definition.label,
        },
      ],
      sceneContext: {
        actId: state.actId,
        sceneId: state.sceneId,
        locationId: state.playerState.locationId,
      },
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'scene_action' as const,
    };
  });
  return parseWorldState({
    ...state,
    revision: events.length,
    simulationTimeMs: events.length * 1_000,
    eventLog: events,
    attractors: state.attractors.map((attractor) => {
      const index = definitions.findIndex((item) => item.attractorId === attractor.attractorId);
      return index < 0
        ? attractor
        : {
            ...attractor,
            status: 'satisfied' as const,
            pressure: 100,
            satisfiedByEventId: events[index]!.eventId,
          };
    }),
  });
}

function buildPlayerActionResultRequest(playerText: string, index: number) {
  const recorded = recordCampaignPlayerInput(
    createCampaignWorldInitialState(),
    `command.player-action-result.${index}`,
    playerText,
    'player_action',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    `request.player-action-result.${index}.arbitration`,
  );
  const arbitrated = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'action',
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
  });
  return {
    arbitrated,
    request: buildCampaignWorldEvolutionRequest(
      arbitrated,
      `request.player-action-result.${index}.world`,
      'xu-shu',
      playerText,
    ),
  };
}

function playerActionResultResponse(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  const action = request.allowedActions[0]!;
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: 'player_action_result', status: 'success' },
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: ['player'],
        text: '你伏低身形，从当前阵前位置开始核对营门、旗号与车辙的对应变化。',
      },
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '先把亲眼所见逐项记下，不必急着替阵势下定论。',
      },
    ],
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
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  };
}

describe('state-driven campaign hooks', () => {
  it('keeps stable conflict hooks without authored task titles, goals, choices or results', () => {
    expect(SIX_ACT_WORLD_ADAPTERS.list()).toHaveLength(6);
    const hookIds = new Set<string>();
    for (const definition of SIX_ACT_CAMPAIGN_DEFINITIONS) {
      expect(definition.hooks.length).toBeGreaterThan(0);
      expect(definition).not.toHaveProperty('opportunities');
      for (const hook of definition.hooks) {
        expect(hookIds.has(hook.hookId)).toBe(false);
        hookIds.add(hook.hookId);
        expect(hook.tension.length).toBeGreaterThan(0);
        expect(hook.stakes.length).toBeGreaterThan(0);
        expect(hook.authorityBoundary.length).toBeGreaterThan(0);
        expect(hook).not.toHaveProperty('title');
        expect(hook).not.toHaveProperty('objective');
        expect(hook).not.toHaveProperty('duty');
        expect(hook).not.toHaveProperty('choices');
        expect(hook).not.toHaveProperty('outcome');
        expect(hook).not.toHaveProperty('completionAttractorId');
      }
    }
  });

  it('selects the same active hook when authored array order changes and drops expired hooks', () => {
    const state = createCampaignWorldInitialState();
    const definition = SIX_ACT_CAMPAIGN_DEFINITIONS[0]!;
    const currentAttractorId = nextCampaignMilestone(state)!.attractorId;
    const selected = selectCampaignHook(definition, state, currentAttractorId)!;
    const reversed = selectCampaignHook(
      { ...definition, hooks: [...definition.hooks].reverse() },
      state,
      currentAttractorId,
    )!;
    expect(reversed.hookId).toBe(selected.hookId);

    const progressed = {
      ...state,
      attractors: state.attractors.map((attractor) =>
        attractor.attractorId === currentAttractorId
          ? { ...attractor, status: 'satisfied' as const }
          : attractor,
      ),
    };
    expect(
      selectCampaignHook(definition, progressed, 'attractor.act1.zhaoyun-breaks-formation')?.hookId,
    ).toBe('opportunity.act1.support-breakthrough');
  });

  it('never infers resolved hooks from a scene position in an older save', () => {
    const initial = createCampaignWorldInitialState();
    const laterScene = SIX_ACT_CAMPAIGN_DEFINITIONS[0]!.hooks[1]!.sceneId;
    const legacy = { ...initial, sceneId: stableId.scene(laterScene) };
    const normalized = normalizeLegacyCampaignOpportunityProgress(legacy);
    expect(normalized).toBe(legacy);
    expect(normalized.campaign.completedOpportunityIds).toEqual([]);
  });
});

describe('explicit player action execution', () => {
  it.each([
    ['核验', 0],
    ['看看', 1],
    ['沿着营门外围仔细观察', 2],
  ])('turns “%s” into a visible result before any NPC reaction', (playerText, index) => {
    const { arbitrated, request } = buildPlayerActionResultRequest(playerText, index);
    expect(request.replyToEvent?.kind).toBe('player_action');
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        kind: 'player_action_result',
        completion: 'required',
        presentation: 'stage_direction',
      }),
    ]);
    expect(request.allowedEffects).toEqual(PLAYER_ACTION_CHARACTER_EFFECTS);
    for (const actor of request.supportingActors ?? []) {
      expect(actor.allowedEffects).toEqual(PLAYER_ACTION_CHARACTER_EFFECTS);
    }
    const response = playerActionResultResponse(request);
    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toBe(response);
    const next = applyCampaignWorldProposal(arbitrated, request, response);
    expect(next.eventLog.at(-1)?.beats.map((beat) => beat.kind)).toEqual([
      'stage_direction',
      'dialogue',
    ]);
    expect(next.playerState.locationId).toBe(arbitrated.playerState.locationId);
    expect(next.campaign.completedOpportunityIds).toEqual(
      arbitrated.campaign.completedOpportunityIds,
    );
    expect(next.attractors).toEqual(arbitrated.attractors);

    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(request, {
        ...response,
        beats: [response.beats[1]!, response.beats[0]!],
      }),
    ).toThrow(/player action result must begin/i);
  });

  it('accepts a visible blocked action without inventing effects and rejects scene/effect drift atomically', () => {
    const { arbitrated, request } = buildPlayerActionResultRequest('徒手推倒整座敌营', 3);
    const base = playerActionResultResponse(request);
    const blocked = {
      ...base,
      resolution: { kind: 'player_action_result' as const, status: 'blocked' as const },
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'action_result' as const,
          depictedCharacterIds: ['player'] as const,
          text: '你才靠近阵前拒马，便被密集守军与壕沟挡住，无法凭一人推倒整座敌营。',
        },
        base.beats[1]!,
      ],
    };
    const next = applyCampaignWorldProposal(arbitrated, request, blocked);
    expect(next.eventLog.at(-1)?.beats[0]?.text).toContain('无法凭一人');
    expect(next.playerState.locationId).toBe(arbitrated.playerState.locationId);
    expect(next.campaign).toEqual(arbitrated.campaign);
    expect(next.attractors).toEqual(arbitrated.attractors);

    const before = structuredClone(arbitrated);
    expect(() =>
      applyCampaignWorldProposal(arbitrated, request, {
        ...blocked,
        destinationLocationId: 'location.act6.enemy-command-tent',
      }),
    ).toThrow(/destination|move/i);
    expect(arbitrated).toEqual(before);
  });
});

describe('structured player action observation', () => {
  it('can preserve a provisional observation chain without granting settlement authority', () => {
    const { arbitrated, request } = buildPlayerActionResultRequest('看看营门', 4);
    const response = {
      ...playerActionResultResponse(request),
      beliefUpdates: [
        {
          beliefId: 'belief.xu-shu.current-gate-clue-is-provisional',
          proposition: '亲卫这次看到的营门迹象可以支持下一步核验，但尚不足以下定论。',
          confidence: 55,
          evidenceKind: 'supports' as const,
        },
      ],
      intentionUpdates: [
        {
          intentionId: request.continuityCreationIds.intentionId!,
          summary: '用一次可见试探核验营门迹象',
          urgency: 'high' as const,
          status: 'active' as const,
        },
      ],
      matterUpdates: [
        {
          matterId: request.continuityCreationIds.matterId!,
          summary: '营门迹象是否真的指向主力仍未确定',
          playerVisible: true,
          status: 'open' as const,
        },
      ],
    };

    const next = applyCampaignWorldProposal(arbitrated, request, response);
    const xuShu = next.characterStates.find((character) => character.characterId === 'xu-shu')!;
    expect(xuShu.beliefs).toContainEqual(
      expect.objectContaining({ beliefId: 'belief.xu-shu.current-gate-clue-is-provisional' }),
    );
    expect(xuShu.intentions).toContainEqual(
      expect.objectContaining({ intentionId: request.continuityCreationIds.intentionId }),
    );
    expect(xuShu.unresolvedMatters).toContainEqual(
      expect.objectContaining({ matterId: request.continuityCreationIds.matterId }),
    );
    expect(next.campaign).toEqual(arbitrated.campaign);
    expect(next.attractors).toEqual(arbitrated.attractors);
  });
});

describe('explicit player speech counterexample', () => {
  it('does not execute an action merely because spoken words describe one', () => {
    const recorded = recordCampaignPlayerInput(
      createCampaignWorldInitialState(),
      'command.spoken-action-counterexample',
      '我去看看。',
      'player_utterance',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.spoken-action-counterexample.arbitration',
    );
    const arbitrated = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
    });
    const request = buildCampaignWorldEvolutionRequest(
      arbitrated,
      'request.spoken-action-counterexample.world',
      'xu-shu',
      '我去看看。',
    );
    expect(request.replyToEvent?.kind).toBe('player_utterance');
    expect(request.allowedActions.some((action) => action.kind === 'player_action_result')).toBe(
      false,
    );
  });
});

describe('state-driven hook progression', () => {
  it('does not require every hook to resolve before historical settlement', () => {
    const ready = actReadyForSettlement();
    expect(ready.campaign.completedOpportunityIds).toEqual([]);
    const settled = SIX_ACT_WORLD_ADAPTERS.get(ready.actId).complete(ready);
    expect(settled.facts[`fact.${ready.actId}.completed`]).toBe(true);
  });

  it('keeps hook resolution separate from historical-attractor progression', () => {
    const state = createCampaignWorldInitialState();
    const hook = SIX_ACT_CAMPAIGN_DEFINITIONS[0]!.hooks[1]!;
    const current = {
      attractorId: 'attractor.act1.zhaoyun-breaks-formation',
      strength: 'elastic' as const,
      status: 'pending' as const,
      pressure: 0,
      label: '赵云奉令破阵',
      bridgeInstruction: '让现场因果自然形成该节点。',
      invariantTags: [],
    };
    const actions = campaignActions(false, true, false, hook, current, true);
    const descriptions = actions.map((action) => action.description).join('\n');
    expect(actions.map((action) => action.actionTag)).toEqual(
      expect.arrayContaining([
        'world-action.campaign.resolve-active-hook',
        CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
      ]),
    );
    expect(descriptions).toContain(hook.tension);
    expect(descriptions).not.toContain('收束当前结构化现场机会');
    expect(descriptions).not.toContain('目标：');

    const withoutOpenPlayerHook = parseWorldState({
      ...state,
      campaign: {
        ...state.campaign,
        completedOpportunityIds: [
          state.campaign.completedOpportunityIds[0] ?? 'opportunity.act1.verify-approach',
        ],
      },
    });
    const actorId = nextCampaignMilestone(withoutOpenPlayerHook)!.ownerCharacterId!;
    const request = buildCampaignWorldEvolutionRequest(
      withoutOpenPlayerHook,
      'request.history-independent-of-hook',
      actorId,
    );
    expect(request.allowedActions.map((action) => action.actionTag)).toContain(
      CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
    );
    const advanced = applyCampaignWorldProposal(
      withoutOpenPlayerHook,
      request,
      progressionResponse(request),
    );
    expect(
      advanced.attractors.find(
        (attractor) => attractor.attractorId === request.currentAttractor!.attractorId,
      ),
    ).toMatchObject({ status: 'satisfied', satisfiedByEventId: expect.any(String) });
  });
});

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
  });
});
