import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldSaveEnvelope,
  parseWorldState,
  stableId,
} from '../../packages/contracts/src/index';
import {
  createCampaignWorldInitialState,
  currentCampaignOpportunity,
} from '../../packages/game-domain/src/index';
import {
  MemoryWorldSavePort,
  createCampaignWorldRuntime,
} from '../../packages/game-runtime/src/index';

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

describe('player-owned real-world wait', () => {
  it('never turns elapsed real time into character silence, a metric cost, or an AI takeover', async () => {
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
          opportunityId: currentCampaignOpportunity(initial)!.opportunityId,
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

    const step = await runtime.tick(15 * 60_000, 'request.player-owned.wait.tick');
    const saved = await port.read(slotId);

    expect(step.request).toBeNull();
    expect(step.view.action.automaticAdvanceDelayMs).toBeNull();
    expect(saved?.state.revision).toBe(waiting.revision);
    expect(saved?.state.eventLog).toEqual(waiting.eventLog);
    expect(saved?.state.campaign.metrics).toEqual(waiting.campaign.metrics);
    expect(saved?.state.campaign.pendingPlayerResponse).toEqual(
      waiting.campaign.pendingPlayerResponse,
    );
  });
});

describe('player-owned evidence progression', () => {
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
    });
    const saved = await port.read(slotId);

    expect(view.sceneId).toBe('scene.act1.report-priority');
    expect(view.action.opportunityId).toBe('opportunity.act1.report-priority');
    expect(saved?.state.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
  });
});
