import { describe, expect, it } from 'vitest';

import {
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
