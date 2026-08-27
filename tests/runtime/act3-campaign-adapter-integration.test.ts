import { describe, expect, it } from 'vitest';

import { SIX_ACT_HISTORY_ATTRACTORS } from '../../packages/chapter-content/src/index';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
  parseNarrativeSummaryResponse,
  parseStableId,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG,
  CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildActRecapRequest,
  buildCampaignWorldEvolutionRequest,
  commitActRecap,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
  nextCampaignOpenSceneActor,
} from '../../packages/game-domain/src/index';
import { CampaignWorldRuntime, MemoryWorldSavePort } from '../../packages/game-runtime/src/index';

function recapText() {
  return '无名亲卫守住本分，依照亲见逐项复命，也把此前疏漏和补救一并记下。此幕既有谋臣与主将主持大局，他只承担交付给自己的职责，不冒领旁人之功；公开评定、指标变化与已经发生的代价都有稳定事实可查，并带入下一幕继续回收。';
}

function campaignResponse(request: AiWorldEvolutionRequest, overrides: Record<string, unknown>) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: request.allowedActions[0]!.actionTag,
    resolution: { kind: 'world_action_result', status: 'success' },
    beats: [],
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
    ...overrides,
  });
}

function completeAndEnterNext(state = createCampaignWorldInitialState()) {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const definitions = SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === state.actId);
  const events = definitions.map((definition, index) => {
    const revision = state.revision + index + 1;
    return {
      eventId: stableId.domainEvent(`event.act3-integration.${state.actId}.${index + 1}`),
      revision,
      occurredAtMs: state.simulationTimeMs + (index + 1) * 1_000,
      kind: 'history_anchor' as const,
      visibility: 'character_experience' as const,
      actorId: definition.ownerCharacterId ?? ('environment' as const),
      audienceCharacterIds: [],
      actionTag: `world-action.${definition.attractorId.replace('attractor.', '')}`,
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'action_result' as const,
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
  const byAttractor = new Map(
    definitions.map((definition, index) => [definition.attractorId, events[index]!.eventId]),
  );
  let next = parseWorldState({
    ...state,
    revision: state.revision + events.length,
    simulationTimeMs: state.simulationTimeMs + events.length * 1_000,
    eventLog: [...state.eventLog, ...events],
    attractors: state.attractors.map((item) =>
      byAttractor.has(item.attractorId)
        ? {
            ...item,
            status: 'satisfied' as const,
            pressure: 100,
            satisfiedByEventId: byAttractor.get(item.attractorId),
          }
        : item,
    ),
  });
  next = adapter.complete(next);
  const request = buildActRecapRequest(next, next.actId);
  next = commitActRecap(
    next,
    request,
    parseNarrativeSummaryResponse(request, {
      contractVersion: 1,
      requestId: request.requestId,
      paragraphs: [
        { text: recapText(), citedSourceIds: request.facts.map((fact) => fact.sourceId) },
      ],
    }),
  );
  return enterNextCampaignAct(next);
}

function act3AfterSecondVisitAtReturnRoad() {
  const state = completeAndEnterNext(completeAndEnterNext());
  const satisfiedIds = new Set([
    'attractor.act3.first-visit-absence',
    'attractor.act3.second-visit-absence',
  ]);
  const events = state.attractors
    .filter((attractor) => satisfiedIds.has(attractor.attractorId))
    .map((attractor, index) => ({
      eventId: stableId.domainEvent(`event.act3.stale-return.${index + 1}`),
      revision: state.revision + index + 1,
      occurredAtMs: state.simulationTimeMs + (index + 1) * 1_000,
      kind: 'history_anchor' as const,
      visibility: 'character_experience' as const,
      actorId: 'liu-bei' as const,
      audienceCharacterIds: [],
      actionTag: `world-action.${attractor.attractorId.replace('attractor.', '')}`,
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'action_result' as const,
          text: '此前到访已经确认未遇孔明。',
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
    }));
  const eventIds = new Map(
    [...satisfiedIds].map((attractorId, index) => [attractorId, events[index]!.eventId]),
  );
  return parseWorldState({
    ...state,
    sceneId: 'scene.act3.return-after-second-visit',
    revision: state.revision + events.length,
    simulationTimeMs: state.simulationTimeMs + events.length * 1_000,
    playerState: { ...state.playerState, locationId: 'location.act3.return-road' },
    characterStates: state.characterStates.map((character) =>
      character.present ? { ...character, locationId: 'location.act3.return-road' } : character,
    ),
    attractors: state.attractors.map((attractor) =>
      satisfiedIds.has(attractor.attractorId)
        ? {
            ...attractor,
            status: 'satisfied' as const,
            pressure: 100,
            satisfiedByEventId: eventIds.get(attractor.attractorId),
          }
        : attractor,
    ),
    eventLog: [...state.eventLog, ...events],
  });
}

function travelBackToCottage() {
  const stale = act3AfterSecondVisitAtReturnRoad();
  const request = buildCampaignWorldEvolutionRequest(
    stale,
    'request.act3.letter.travel',
    nextCampaignOpenSceneActor(stale)!,
  );
  expect(request.allowedActions).toEqual([
    expect.objectContaining({
      actionTag: CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG,
      allowedLocationIds: ['location.act3.cottage-exterior'],
      completion: 'required',
    }),
  ]);
  expect(request.currentAttractor).toBeNull();
  expect(request.mayAdvanceAttractor).toBe(false);
  expect(request.constraints.join('\n')).toContain('本轮是地点桥接');
  expect(request.constraints.join('\n')).not.toContain('刘备亲笔留书并交诸葛均');
  const atCottage = applyCampaignWorldProposal(
    stale,
    request,
    campaignResponse(request, {
      actionTag: CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG,
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '刘备当即勒马折返草庐，亲自补上尚未交出的书信。',
        },
      ],
      destinationLocationId: 'location.act3.cottage-exterior',
    }),
  );
  expect(atCottage).toMatchObject({
    sceneId: 'scene.act3.letter-at-cottage',
    playerState: { locationId: 'location.act3.cottage-exterior' },
  });
  expect(
    atCottage.characterStates.find((character) => character.characterId === 'zhuge-jun'),
  ).toMatchObject({ present: false, locationId: 'location.act3.cottage-exterior' });
  expect(atCottage.eventLog.at(-1)).toMatchObject({
    destinationLocationId: 'location.act3.cottage-exterior',
    establishedCharacterIds: [],
  });
  return atCottage;
}

function handLetterToZhugeJun(state: ReturnType<typeof travelBackToCottage>) {
  const request = buildCampaignWorldEvolutionRequest(
    state,
    'request.act3.letter.encounter',
    nextCampaignOpenSceneActor(state)!,
  );
  expect(request.allowedActions).toEqual([
    expect.objectContaining({
      actionTag: CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
      establishCharacterIds: ['zhuge-jun'],
      completion: 'required',
      description: expect.stringMatching(/before留空.*不得替.*亲卫.*行动/),
    }),
  ]);
  expect(request.requiredSceneSpeakerIds).toEqual(['liu-bei', 'zhuge-jun']);
  expect(request.supportingActors).toContainEqual(
    expect.objectContaining({
      actor: expect.objectContaining({ characterId: 'zhuge-jun' }),
    }),
  );
  expect(request.encounterableCharacters).toContainEqual(
    expect.objectContaining({ characterId: 'zhuge-jun' }),
  );
  const { establishCharacterIds, ...actionWithoutEstablishment } = request.allowedActions[0]!;
  expect(establishCharacterIds).toEqual(['zhuge-jun']);
  expect(() =>
    parseAiWorldEvolutionRequest({
      ...request,
      allowedActions: [actionWithoutEstablishment],
    }),
  ).toThrow(/supporting.*establish/i);
  return applyCampaignWorldProposal(
    state,
    request,
    campaignResponse(request, {
      actionTag: CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '诸葛均应声来到堂前，刘备亲笔写好书信，双手递到他面前。',
        },
        {
          kind: 'dialogue',
          phase: 'action_result',
          speakerId: 'liu-bei',
          addressedCharacterIds: ['zhuge-jun'],
          text: '烦请转交令兄。',
        },
        {
          kind: 'dialogue',
          phase: 'action_result',
          speakerId: 'zhuge-jun',
          addressedCharacterIds: ['liu-bei'],
          text: '请放心，我会亲手交给家兄。',
        },
      ],
      establishedCharacterIds: ['zhuge-jun'],
      supportingActorUpdates: [
        {
          actorId: 'zhuge-jun',
          interactionObligationResolution: null,
          evidence: [],
          beliefUpdates: [],
          knowledgeUpdates: [],
          intentionUpdates: [],
          commitmentUpdates: [],
          matterUpdates: [],
          relationshipAttitudeUpdate: null,
          emotionalState: '平静',
        },
      ],
    }),
  );
}

describe('third act inside the six-act campaign', () => {
  it('bridges a stale return-road save back to the cottage and completes the letter through a declared encounter', () => {
    const received = handLetterToZhugeJun(travelBackToCottage());
    expect(received.eventLog.at(-1)?.establishedCharacterIds).toEqual(['zhuge-jun']);
    expect(
      received.attractors.find(
        (attractor) => attractor.attractorId === 'attractor.act3.liu-bei-letter',
      ),
    ).toMatchObject({ status: 'satisfied' });
    expect(received.campaign.completedOpportunityIds).toContain('opportunity.act3.letter-handoff');
    expect(received.activeInteraction).toBeNull();

    const onReturnRoad = SIX_ACT_WORLD_ADAPTERS.get(received.actId).advanceAfterSceneAction(
      received,
    );
    expect(onReturnRoad.playerState.locationId).toBe('location.act3.return-road');
    expect(
      onReturnRoad.characterStates.find((character) => character.characterId === 'liu-bei'),
    ).toMatchObject({ present: true, locationId: 'location.act3.return-road' });
    expect(
      onReturnRoad.characterStates.find((character) => character.characterId === 'zhuge-jun'),
    ).toMatchObject({ present: true, locationId: 'location.act3.cottage-exterior' });
  });
});

describe('third act campaign runtime compatibility', () => {
  it('uses the shared state-driven hook runtime instead of the legacy fixed act adapter', async () => {
    const act3 = completeAndEnterNext(completeAndEnterNext());
    const metricsBefore = act3.campaign.metrics;
    const recapsBefore = act3.campaign.actSummaries;
    const savePort = new MemoryWorldSavePort();
    const runtime = new CampaignWorldRuntime({ savePort, clock: { nowMs: () => 50_000 } });
    const slotId = stableId.saveSlot('slot.act3.adapter.integration');
    await runtime.startNew(slotId);
    const envelope = (await savePort.read(slotId))!;
    await savePort.write({ ...envelope, state: act3 });
    await runtime.load(slotId);

    const step = await runtime.tick(25_000, 'request.act3.state-driven');

    expect(step.request?.allowedActions.map((action) => action.actionTag)).toEqual([
      CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
    ]);
    expect(step.request?.constraints.join('\n')).toContain('清楚的玩家介入点');
    expect(step.request?.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.advance-story',
    );
    expect(SIX_ACT_WORLD_ADAPTERS.get(act3.actId).currentHook(act3)?.hookId).toBe(
      'opportunity.act3.first-preparation',
    );
    expect(act3.campaign.metrics).toEqual(metricsBefore);
    expect(act3.campaign.actSummaries).toEqual(recapsBefore);
  });

  it('reopens a silent interaction for arbitration without changing campaign state', async () => {
    const act3 = completeAndEnterNext(completeAndEnterNext());
    const savePort = new MemoryWorldSavePort();
    const runtime = new CampaignWorldRuntime({ savePort, clock: { nowMs: () => 50_000 } });
    const slotId = stableId.saveSlot('slot.act3.adapter.silent-retry');
    await runtime.startNew(slotId);
    const envelope = (await savePort.read(slotId))!;
    const interactionId = parseStableId<string>(
      'interaction.act3.silent-retry',
      'test.interactionId',
    );
    const triggerEventId = act3.eventLog.at(-1)!.eventId;
    const silent = parseWorldState({
      ...act3,
      activeInteraction: {
        interactionId,
        triggerEventId,
        stage: 'awaiting_scene_action',
        plannedTurns: [],
        completedActorIds: [],
        sceneActionCommitted: false,
        playerActionRequested: false,
      },
    });
    await savePort.write({ ...envelope, state: silent });
    await runtime.load(slotId);

    expect(await runtime.reconsiderSilentInteractionForRetry()).toBe(true);
    const saved = (await savePort.read(slotId))!.state;
    expect(saved.activeInteraction?.stage).toBe('awaiting_arbitration');
    expect(saved.campaign).toEqual(act3.campaign);
    expect(await runtime.reconsiderSilentInteractionForRetry()).toBe(false);
  });
});

describe('campaign exhausted interaction recovery', () => {
  it('reopens an exhausted reaction stage and clears old responders from its replacement plan', async () => {
    const act3 = completeAndEnterNext(completeAndEnterNext());
    const savePort = new MemoryWorldSavePort();
    const runtime = new CampaignWorldRuntime({ savePort, clock: { nowMs: () => 50_000 } });
    const slotId = stableId.saveSlot('slot.act3.adapter.exhausted-retry');
    await runtime.startNew(slotId);
    const envelope = (await savePort.read(slotId))!;
    await savePort.write({ ...envelope, state: act3 });
    await runtime.load(slotId);
    const submitted = await runtime.submitPlayerInput(
      'command.act3.adapter.exhausted-retry',
      '主公，我已经把能核验的地方逐项看过。',
      'request.act3.adapter.exhausted-original',
    );
    const actorId = submitted.arbitrationRequest.candidates[0]!.characterId;
    await runtime.commitArbitration(submitted.arbitrationRequest, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: submitted.arbitrationRequest.requestId,
      basedOnRevision: submitted.arbitrationRequest.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId, role: 'primary', reason: 'authority_duty' }],
    });
    const planned = (await savePort.read(slotId))!;
    await savePort.write({
      ...planned,
      state: parseWorldState({
        ...planned.state,
        activeInteraction: {
          ...planned.state.activeInteraction!,
          stage: 'awaiting_reactions',
          completedActorIds: [actorId],
          sceneActionCommitted: false,
        },
      }),
    });
    await runtime.load(slotId);

    expect(await runtime.reconsiderSilentInteractionForRetry()).toBe(true);
    const replacement = runtime.arbitrationFor('request.act3.adapter.exhausted-retry');
    expect(
      replacement.candidates.find((candidate) => candidate.characterId === actorId),
    ).toMatchObject({ alreadyResponded: true });
    const replacementActorId = replacement.candidates.find(
      (candidate) => !candidate.alreadyResponded,
    )!.characterId;
    await runtime.commitArbitration(replacement, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: replacement.requestId,
      basedOnRevision: replacement.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: replacementActorId, role: 'primary', reason: 'authority_duty' }],
    });
    expect((await savePort.read(slotId))!.state.activeInteraction).toMatchObject({
      stage: 'awaiting_reactions',
      completedActorIds: [],
    });
  });
});
