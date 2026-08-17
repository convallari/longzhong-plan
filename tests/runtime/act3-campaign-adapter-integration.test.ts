import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
} from '../../packages/chapter-content/src/index';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseStableId,
  parseWorldState,
  parseNarrativeSummaryResponse,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  buildActRecapRequest,
  commitActRecap,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
  SIX_ACT_WORLD_ADAPTERS,
} from '../../packages/game-domain/src/index';
import { CampaignWorldRuntime, MemoryWorldSavePort } from '../../packages/game-runtime/src/index';

function recapText() {
  return '无名亲卫守住本分，依照亲见逐项复命，也把此前疏漏和补救一并记下。此幕既有谋臣与主将主持大局，他只承担交付给自己的职责，不冒领旁人之功；公开评定、指标变化与已经发生的代价都有稳定事实可查，并带入下一幕继续回收。';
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
  const campaignDefinition = SIX_ACT_CAMPAIGN_DEFINITIONS.find(
    (definition) => definition.actId === state.actId,
  )!;
  const completedOpportunityIds =
    campaignDefinition.sceneHookId === undefined
      ? campaignDefinition.opportunities.map((opportunity) => opportunity.opportunityId)
      : [];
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
    campaign: {
      ...state.campaign,
      completedOpportunityIds: [
        ...new Set([...state.campaign.completedOpportunityIds, ...completedOpportunityIds]),
      ],
    },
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

function responseFor(
  request: AiWorldEvolutionRequest,
  actionTag: string,
): AiWorldEvolutionResponse {
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag)!;
  const established = action.establishCharacterIds ?? [];
  const followups = action.requiredFollowupCharacterIds ?? [];
  const destination = action.allowedLocationIds[0] ?? null;
  const addressed = followups.length > 0 ? followups : [];
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag,
    beats: [
      action.presentation === 'dialogue'
        ? {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: addressed,
            text:
              actionTag === 'world-action.act3.encounter-longzhong-farmer'
                ? '老丈，敢问卧龙先生住在何处？'
                : actionTag === 'world-action.act3.encounter-cottage-boy'
                  ? '敢问先生今日可在庐中？'
                  : '眼下所见尚须核验，不可越过人物职分作答。',
          }
        : {
            kind: 'stage_direction',
            phase: destination === null ? 'current_scene' : 'action_result',
            text:
              destination === null
                ? '刘备核对礼单，仍按原定求访次序准备。'
                : '一行人走完必要路程，抵达下一个求访现场。',
          },
    ],
    establishedCharacterIds: established,
    responseRequiredFromCharacterIds: followups,
    interactionObligationKind: action.interactionObligationKind ?? null,
    interactionObligationResolution: request.interaction?.obligationId ? 'answered' : null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: destination,
    completedActionTag: action.completion === 'required' ? actionTag : null,
    progressionAttractorId: null,
    nextDecisionInMs: 45_000,
  };
}

// This path deliberately spans two completed acts, two open encounters and a follow-up turn.
// eslint-disable-next-line max-lines-per-function
describe('third-act legacy scene hook inside the six-act campaign', () => {
  it('preserves prior acts and advances the original farmer then cottage-boy encounter order', async () => {
    const act2 = completeAndEnterNext();
    const act3 = completeAndEnterNext(act2);
    const metricsBefore = act3.campaign.metrics;
    const recapsBefore = act3.campaign.actSummaries;
    const act1EventId = act3.eventLog[0]!.eventId;
    const savePort = new MemoryWorldSavePort();
    const runtime = new CampaignWorldRuntime({ savePort, clock: { nowMs: () => 50_000 } });
    const slotId = stableId.saveSlot('slot.act3.adapter.integration');
    await runtime.startNew(slotId);
    const envelope = (await savePort.read(slotId))!;
    await savePort.write({ ...envelope, state: act3 });
    await runtime.load(slotId);
    let step = await runtime.tick(45_000, 'request.act3.adapter.to-foothill');
    expect(step.request?.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.act3.advance-story',
    ]);
    await runtime.commitEvolution(
      step.request!,
      responseFor(step.request!, 'world-action.act3.advance-story'),
    );

    step = await runtime.tick(45_000, 'request.act3.adapter.farmer');
    expect(step.request?.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.act3.encounter-longzhong-farmer',
    ]);
    await runtime.commitEvolution(
      step.request!,
      responseFor(step.request!, 'world-action.act3.encounter-longzhong-farmer'),
    );
    const farmerReply = runtime.nextInteractionStep('request.act3.adapter.farmer-reply');
    await runtime.commitEvolution(
      farmerReply.request!,
      responseFor(farmerReply.request!, 'world-action.act3.respond-to-character'),
    );
    step = await runtime.tick(45_000, 'request.act3.adapter.to-cottage');
    await runtime.commitEvolution(
      step.request!,
      responseFor(step.request!, 'world-action.act3.advance-story'),
    );
    step = await runtime.tick(45_000, 'request.act3.adapter.cottage-boy');
    expect(step.request?.allowedActions.map((action) => action.actionTag)).toEqual([
      'world-action.act3.encounter-cottage-boy',
    ]);

    const saved = (await savePort.read(slotId))!.state;
    expect(saved.campaign.metrics).toEqual(metricsBefore);
    expect(saved.campaign.actionEvidence).toEqual([]);
    expect(saved.campaign.actSummaries).toEqual(recapsBefore);
    expect(saved.eventLog.some((event) => event.eventId === act1EventId)).toBe(true);
    expect(saved.facts['fact.act3.encountered-longzhong-farmer']).toBe(true);
    expect(SIX_ACT_WORLD_ADAPTERS.get(saved.actId).currentOpportunity(saved)?.opportunityId).toBe(
      'opportunity.act3.route-verification',
    );
    expect(saved.campaign.playerKnowledge).not.toContainEqual(
      expect.objectContaining({ factId: 'fact.act4.reader-only-longzhong-counsel' }),
    );
  });

  it('reopens a silent legacy interaction for arbitration without changing campaign state', async () => {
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
