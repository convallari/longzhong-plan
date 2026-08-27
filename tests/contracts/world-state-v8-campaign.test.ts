import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  WORLD_STATE_SCHEMA_VERSION,
  parseOrMigrateWorldSaveEnvelope,
  parseCampaignActionResolutions,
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

function legacyEvidenceEvents() {
  const observation = {
    eventId: 'event.legacy.observation',
    revision: 1,
    occurredAtMs: 1_000,
    kind: 'player_action',
    visibility: 'character_experience',
    actorId: 'player',
    audienceCharacterIds: ['xu-shu'],
    actionTag: 'world-action.legacy.observation',
    beats: [{ kind: 'player_input', phase: 'current_scene', text: '我核过旗号与车辙。' }],
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: 'interaction.legacy.observation',
    rootEventId: null,
    turnRole: 'player_input',
  };
  const standing = {
    eventId: 'event.legacy.public-evaluation',
    revision: 2,
    occurredAtMs: 2_000,
    kind: 'npc_action',
    visibility: 'character_experience',
    actorId: 'liu-bei',
    audienceCharacterIds: [],
    actionTag: 'world-action.act1.xinye-trial.public-evaluation',
    beats: [{ kind: 'system', phase: 'action_result', text: '刘备作出公开评定。' }],
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'autonomous',
  };
  return { observation, standing };
}

function legacyV7EvidenceEnvelope() {
  const envelope = legacyV7Envelope();
  const events = legacyEvidenceEvents();
  return {
    ...envelope,
    state: {
      ...envelope.state,
      revision: 2,
      eventLog: [events.observation, events.standing],
      campaign: {
        ...envelope.state.campaign,
        metrics: { intelligence: 55, coordination: 50, readiness: 50, standing: 53 },
        metricEvidence: [
          {
            evidenceId: 'metric-evidence.legacy.observation',
            metricId: 'intelligence',
            actId: envelope.state.actId,
            sourceEventId: events.observation.eventId,
            delta: 5,
            reason: '核对旗号与车辙后形成可靠观察',
            resultingValue: 55,
          },
          {
            evidenceId: 'metric-evidence.legacy.standing',
            metricId: 'standing',
            actId: envelope.state.actId,
            sourceEventId: events.standing.eventId,
            delta: 3,
            reason: '旧版公开评价',
            resultingValue: 53,
          },
        ],
        actionEvidence: [
          {
            evidenceId: 'action-evidence.legacy.observation',
            actId: envelope.state.actId,
            opportunityId: 'opportunity.act1.verify-approach',
            interactionId: 'interaction.legacy.observation',
            category: 'observation',
            level: 'reliable',
            dutyRelevance: 'direct',
            sourceEventIds: [events.observation.eventId],
            resultEventId: events.observation.eventId,
            metricEvidenceId: 'metric-evidence.legacy.observation',
            rationale: '核对旗号与车辙后形成可靠观察',
            remediationNeeded: false,
          },
        ],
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

  it('migrates a v7 envelope without turning old standing or timeouts into integrity', () => {
    const migrated = parseOrMigrateWorldSaveEnvelope(legacyV7Envelope());

    expect(migrated.contractVersion).toBe(8);
    expect(migrated.state.schemaVersion).toBe(8);
    expect(migrated.state.campaign.metrics).toEqual({
      insight: 50,
      execution: 50,
      coordination: 50,
      integrity: 50,
    });
    expect(migrated.state.campaign.metricEvidence).toEqual([]);
    expect(migrated.state.campaign).not.toHaveProperty('playerSilenceCount');
    expect(migrated.state.campaign).not.toHaveProperty('timedOutDutyOpportunityIds');
  });

  it('recomputes traceable v7 observation evidence while dropping public standing', () => {
    const migrated = parseOrMigrateWorldSaveEnvelope(legacyV7EvidenceEnvelope());

    expect(migrated.state.campaign.metrics).toEqual({
      insight: 55,
      execution: 50,
      coordination: 50,
      integrity: 50,
    });
    expect(migrated.state.campaign.metricEvidence).toEqual([
      expect.objectContaining({
        evidenceId: 'metric-evidence.legacy.observation',
        metricId: 'insight',
        resultingValue: 55,
      }),
    ]);
    expect(migrated.state.campaign.actionEvidence[0]?.metricEvidenceId).toBe(
      'metric-evidence.legacy.observation',
    );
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
