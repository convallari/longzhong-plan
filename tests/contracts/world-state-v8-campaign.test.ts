import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  WORLD_STATE_SCHEMA_VERSION,
  parseCampaignActionResolutions,
  parseWorldSaveEnvelope,
  parseWorldState,
} from '../../packages/contracts/src/index';
import { createCampaignWorldInitialState } from '../../packages/game-domain/src/index';

function legacyV7Envelope() {
  const current = createCampaignWorldInitialState();
  return {
    contractVersion: 7,
    slotId: 'slot.world.v7-migration',
    contentVersion: current.contentVersion,
    createdAtMs: 10,
    updatedAtMs: 20,
    state: {
      ...current,
      schemaVersion: 7,
      campaign: {
        ...current.campaign,
        metrics: { intelligence: 50, coordination: 50, readiness: 50, standing: 50 },
        metricEvidence: [],
        pendingPlayerResponse: null,
        playerSilenceCount: 2,
        timedOutDutyOpportunityIds: ['opportunity.act1.verify-approach'],
      },
    },
  };
}

describe('WorldState v8 campaign contract', () => {
  it('uses four orthogonal metric IDs and has no wall-clock silence state', () => {
    const state = createCampaignWorldInitialState();

    expect(WORLD_STATE_SCHEMA_VERSION).toBe(8);
    expect(WORLD_SAVE_CONTRACT_VERSION).toBe(8);
    expect(state.campaign.metrics).toEqual({
      insight: 50,
      execution: 50,
      coordination: 50,
      integrity: 50,
    });
    expect(state.campaign).not.toHaveProperty('playerSilenceCount');
    expect(state.campaign).not.toHaveProperty('timedOutDutyOpportunityIds');
    expect(parseWorldState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('reads a Save v8 campaign payload without the additive mini-game run field', () => {
    const state = createCampaignWorldInitialState();
    const legacyShape = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    const campaign = legacyShape.campaign as Record<string, unknown>;
    delete campaign.miniGameRuns;
    expect(parseWorldState(legacyShape).campaign.miniGameRuns).toEqual([]);
  });

  it('rejects pre-v8 envelopes instead of migrating them into the current campaign', () => {
    expect(() => parseWorldSaveEnvelope(legacyV7Envelope())).toThrow(/version/i);
  });

  it('loads old action resolutions without inventing participation or personal cost', () => {
    const [resolution] = parseCampaignActionResolutions([
      {
        resolutionId: 'action-resolution.legacy.no-effect',
        actId: 'act1.xinye-trial',
        opportunityId: 'opportunity.act1.verify-approach',
        interactionId: 'interaction.legacy.no-effect',
        requestId: 'request.legacy.no-effect',
        status: 'no_effect',
        subjectEventIds: ['event.legacy.observation'],
        resultEventId: 'event.legacy.observation',
        evidenceId: null,
        reason: '旧存档没有保存更细的参与结果。',
        resolvedAtRevision: 1,
      },
    ]);

    expect(resolution).toMatchObject({
      participationOutcome: 'unclassified_no_effect',
      personalCost: null,
    });
  });
});
