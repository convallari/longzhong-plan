import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldSaveEnvelope,
  parseWorldState,
  stableId,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
  campaignPlayerInactivityActionTag,
  createCampaignWorldInitialState,
  currentCampaignHook,
} from '../../packages/game-domain/src/index';
import {
  MemoryWorldSavePort,
  createCampaignWorldRuntime,
} from '../../packages/game-runtime/src/index';
import { acceptingResponse } from './support/game-web-world-session-support';

function legacyUnpromptedState() {
  const initial = createCampaignWorldInitialState();
  const hook = currentCampaignHook(initial)!;
  return parseWorldState({
    ...initial,
    revision: 1,
    simulationTimeMs: 25_000,
    eventLog: [
      {
        eventId: stableId.domainEvent('event.player-owned.legacy-unprompted'),
        revision: 1,
        occurredAtMs: 25_000,
        kind: 'environment',
        visibility: 'character_experience',
        actorId: 'environment',
        audienceCharacterIds: [],
        actionTag: campaignPlayerInactivityActionTag(hook.hookId),
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '片刻过去，亲卫没有介入眼前之事。',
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
  });
}

describe('player-owned proactive invitation', () => {
  it('requires the NPC to establish a real wait before inactivity can take over', async () => {
    const slotId = stableId.saveSlot('slot.player-owned.proactive-invitation');
    const port = new MemoryWorldSavePort();
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 1 } });
    await runtime.startNew(slotId);

    const opening = await runtime.openAct('request.player-owned.proactive-invitation');
    const action = opening.request!.allowedActions[0]!;
    expect(action).toMatchObject({
      actionTag: CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
      kind: 'speak',
      completion: 'open',
    });

    const response = acceptingResponse(opening.request!, action);
    await expect(
      runtime.commitEvolution(opening.request!, {
        ...response,
        playerResponseExpectation: 'none',
      }),
    ).rejects.toThrow(/player response wait invitation must declare/i);

    await runtime.resume();
    const waiting = await runtime.commitEvolution(opening.request!, response);
    expect(waiting.action).toMatchObject({
      awaitingPlayerResponse: true,
      automaticAdvanceDelayMs: 25_000,
    });
    expect((await port.read(slotId))!.state.campaign.pendingPlayerResponse).toMatchObject({
      requestedByCharacterId: opening.request!.actor.characterId,
      expectation: 'requested',
    });
  });

  it('removes legacy unprompted inactivity before resuming an existing save', async () => {
    const legacy = legacyUnpromptedState();
    const slotId = stableId.saveSlot('slot.player-owned.legacy-unprompted');
    const port = new MemoryWorldSavePort();
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId,
        contentVersion: legacy.contentVersion,
        createdAtMs: 1,
        updatedAtMs: 1,
        state: legacy,
      }),
    );
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });

    await runtime.load(slotId);
    const resumed = await runtime.tick(0, 'request.player-owned.legacy-unprompted');

    expect((await port.read(slotId))!.state.eventLog).toEqual([]);
    expect(resumed.request?.allowedActions).toEqual([
      expect.objectContaining({ actionTag: CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG }),
    ]);
  });
});

const ACCEPTED_INTERACTION_ID = 'interaction.player-owned.accepted';
const ACCEPTED_PLAYER_EVENT_ID = stableId.domainEvent('event.player-owned.accepted.player');

function acceptedPlayerEvent() {
  return {
    eventId: ACCEPTED_PLAYER_EVENT_ID,
    revision: 1,
    occurredAtMs: 1_000,
    kind: 'player_utterance' as const,
    visibility: 'character_experience' as const,
    actorId: 'player' as const,
    audienceCharacterIds: [stableId.character('xu-shu')],
    actionTag: 'world-action.test.player-observation',
    beats: [
      {
        kind: 'player_input' as const,
        phase: 'current_scene' as const,
        text: '轻兵和小旗换了位置，中军大旗与车辙却没动；我判断主力没有跟着换位。',
      },
    ],
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: ACCEPTED_INTERACTION_ID,
    rootEventId: ACCEPTED_PLAYER_EVENT_ID,
    turnRole: 'player_input' as const,
  };
}

function acceptedReplyEvent() {
  return {
    eventId: stableId.domainEvent('event.player-owned.accepted.reply'),
    revision: 2,
    occurredAtMs: 2_000,
    kind: 'npc_utterance' as const,
    visibility: 'character_experience' as const,
    actorId: stableId.character('xu-shu'),
    audienceCharacterIds: ['player' as const],
    actionTag: 'world-action.test.npc-reply',
    beats: [
      {
        kind: 'dialogue' as const,
        phase: 'current_scene' as const,
        speakerId: stableId.character('xu-shu'),
        addressedCharacterIds: ['player' as const],
        text: '你分清了所见与推断，这一步可以作为判断依据。',
      },
    ],
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: ACCEPTED_INTERACTION_ID,
    rootEventId: ACCEPTED_PLAYER_EVENT_ID,
    turnRole: 'primary_response' as const,
  };
}

function acceptedEvidenceReadyState() {
  const initial = createCampaignWorldInitialState();
  return parseWorldState({
    ...initial,
    revision: 2,
    eventLog: [acceptedPlayerEvent(), acceptedReplyEvent()],
    activeInteraction: null,
  });
}

async function waitingRuntime() {
  const initial = createCampaignWorldInitialState();
  const requestedByCharacterId = stableId.character('xu-shu');
  const sourceEventId = stableId.domainEvent('event.world.1');
  const waiting = parseWorldState({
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
  const slotId = stableId.saveSlot('slot.player-owned.wait');
  const port = new MemoryWorldSavePort();
  await port.write(
    parseWorldSaveEnvelope({
      contractVersion: WORLD_SAVE_CONTRACT_VERSION,
      slotId,
      contentVersion: waiting.contentVersion,
      createdAtMs: 1,
      updatedAtMs: 1,
      state: waiting,
    }),
  );
  const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 2 } });
  await runtime.load(slotId);
  return { waiting, sourceEventId, slotId, port, runtime };
}

describe('player-owned real-world wait', () => {
  it('records public inactivity and lets the NPC take over in the same AI step', async () => {
    const { waiting, sourceEventId, slotId, port, runtime } = await waitingRuntime();

    const first = await runtime.tick(25_000, 'request.player-owned.wait.first');
    const afterFirstTick = (await port.read(slotId))!.state;

    expect(first.request).not.toBeNull();
    expect(first.view.action.automaticAdvanceDelayMs).toBe(25_000);
    expect(first.request!.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
        completion: 'required',
      }),
    ]);
    expect(afterFirstTick.campaign.pendingPlayerResponse).toBeNull();
    expect(afterFirstTick.campaign.metrics).toEqual(waiting.campaign.metrics);
    expect(afterFirstTick.campaign.actionEvidence).toEqual(waiting.campaign.actionEvidence);
    expect(afterFirstTick.eventLog.at(-1)).toMatchObject({
      kind: 'environment',
      actorId: 'environment',
      actionTag: expect.stringContaining(currentCampaignHook(waiting)!.hookId),
      rootEventId: sourceEventId,
      beats: [expect.objectContaining({ text: expect.stringContaining('没有回应') })],
    });
    expect(first.request!.constraints.join('\n')).toContain('不表示同意、拒绝、承诺');
    expect(first.request!.constraints.join('\n')).toContain('不得再次声明等待亲卫回答');

    const resolution = acceptingResponse(first.request!, first.request!.allowedActions[0]!);
    await runtime.commitEvolution(first.request!, resolution);
    const completed = (await port.read(slotId))!.state;
    expect(completed.campaign.completedOpportunityIds).toContain(
      currentCampaignHook(waiting)!.hookId,
    );
    expect(completed.campaign.actionEvidence).toEqual(waiting.campaign.actionEvidence);
    expect(completed.campaign.metrics).toEqual(waiting.campaign.metrics);
  });
});

describe('player-owned repeated wait rejection', () => {
  it('rejects an AI attempt to recreate formal waiting after visible inactivity', async () => {
    const { runtime } = await waitingRuntime();
    const first = await runtime.tick(25_000, 'request.player-owned.wait.retry');
    const action = first.request!.allowedActions[0]!;
    const response = acceptingResponse(first.request!, action);
    const repeatedWait = {
      ...response,
      beats: [
        ...response.beats,
        {
          kind: 'dialogue' as const,
          phase: 'action_result' as const,
          speakerId: first.request!.actor.characterId,
          addressedCharacterIds: ['player' as const],
          text: '亲卫，你仍须在这里作答。',
        },
      ],
      playerResponseExpectation: 'requested' as const,
    };

    await expect(runtime.commitEvolution(first.request!, repeatedWait)).rejects.toThrow(
      /cannot wait for the player again|cannot overlap another required outcome/i,
    );
  });
});

describe('player-owned evidence progression', () => {
  it('queues immediate NPC takeover after a no-effect interaction without awarding evidence', async () => {
    const evidenceReady = acceptedEvidenceReadyState();
    const slotId = stableId.saveSlot('slot.player-owned.no-effect');
    const port = new MemoryWorldSavePort();
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId,
        contentVersion: evidenceReady.contentVersion,
        createdAtMs: 1,
        updatedAtMs: 1,
        state: evidenceReady,
      }),
    );
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 3 } });
    await runtime.load(slotId);
    const request = runtime.evidenceRequest(
      'request.player-owned.no-effect',
      ACCEPTED_INTERACTION_ID,
    );
    const view = await runtime.commitEvidence(request, {
      contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: ACCEPTED_INTERACTION_ID,
      claims: [],
      noClaimReason: '这次交流没有形成可计入当前职责的行动证据。',
      noClaimOutcome:
        request.playerInputKind === 'player_action' ? 'attempted_no_effect' : 'expression_only',
      personalCost: null,
    });
    const saved = (await port.read(slotId))!.state;

    expect(view.action.automaticAdvanceDelayMs).toBe(1);
    expect(saved.campaign.completedOpportunityIds).not.toContain(
      'opportunity.act1.verify-approach',
    );
    expect(saved.campaign.actionEvidence).toEqual([]);
    expect(saved.campaign.metrics).toEqual(evidenceReady.campaign.metrics);

    const takeover = await runtime.tick(1, 'request.player-owned.no-effect.takeover');
    expect(takeover.request?.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
        completion: 'required',
      }),
    ]);
  });
});

describe('player-owned accepted evidence progression', () => {
  it('advances an ordinary player-owned scene only after accepted direct evidence', async () => {
    const evidenceReady = acceptedEvidenceReadyState();
    const slotId = stableId.saveSlot('slot.player-owned.accepted');
    const port = new MemoryWorldSavePort();
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId,
        contentVersion: evidenceReady.contentVersion,
        createdAtMs: 1,
        updatedAtMs: 1,
        state: evidenceReady,
      }),
    );
    const runtime = createCampaignWorldRuntime({ savePort: port, clock: { nowMs: () => 3 } });
    await runtime.load(slotId);
    const request = runtime.evidenceRequest(
      'request.player-owned.accepted',
      ACCEPTED_INTERACTION_ID,
    );
    const view = await runtime.commitEvidence(request, {
      contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: ACCEPTED_INTERACTION_ID,
      claims: [
        {
          category: 'observation',
          level: 'reliable',
          dutyRelevance: 'direct',
          sourceEventIds: request.subjectEventIds,
          rationale: '玩家区分可见事实与专业推断，直接完成了当前核验职责。',
          remediationNeeded: false,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    });
    const saved = await port.read(slotId);

    expect(view.sceneId).toBe('scene.act1.verify-formation');
    expect(view.action).not.toHaveProperty('opportunityId');
    expect(saved?.state.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );

    const progression = await runtime.tick(
      25_000,
      'request.player-owned.accepted.progress-attractor',
    );
    expect(progression.request?.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.campaign.advance-current-attractor',
        completion: 'required',
      }),
    ]);
    await runtime.commitEvolution(
      progression.request!,
      acceptingResponse(progression.request!, progression.request!.allowedActions[0]!),
    );
    expect((await port.read(slotId))?.state.attractors[0]).toMatchObject({
      status: 'satisfied',
    });
  });
});
