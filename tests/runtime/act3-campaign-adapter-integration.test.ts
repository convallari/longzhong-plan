import { describe, expect, it } from 'vitest';

import { SIX_ACT_HISTORY_ATTRACTORS } from '../../packages/chapter-content/src/index';
import {
  parseNarrativeSummaryResponse,
  parseStableId,
  parseWorldState,
  stableId,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  SIX_ACT_WORLD_ADAPTERS,
  buildActRecapRequest,
  commitActRecap,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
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

describe('third act inside the six-act campaign', () => {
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
