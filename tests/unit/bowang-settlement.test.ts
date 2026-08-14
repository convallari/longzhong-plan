import { describe, expect, it } from 'vitest';

import { ACT6_CAMPAIGN_DEFINITION } from '../../packages/chapter-content/src/campaign-acts/act6';
import {
  stableId,
  type CampaignActionEvidence,
  type CampaignEvidenceCategory,
  type CampaignEvidenceLevel,
} from '../../packages/contracts/src/index';
import {
  assignBowangDuty,
  bowangLocalCost,
  createAct3WorldInitialState,
  settleBowangDuty,
} from '../../packages/game-domain/src/index';

function semanticEvidence(
  evidenceId: string,
  actId: string,
  category: CampaignEvidenceCategory,
  level: CampaignEvidenceLevel = 'reliable',
): CampaignActionEvidence {
  return {
    evidenceId,
    actId: stableId.act(actId),
    opportunityId: `opportunity.test.${evidenceId}`,
    interactionId: `interaction.test.${evidenceId}`,
    category,
    level,
    dutyRelevance: level.endsWith('_failure') ? 'overreach' : 'direct',
    sourceEventIds: [stableId.domainEvent(`event.test.source.${evidenceId}`)],
    resultEventId: stableId.domainEvent(`event.test.result.${evidenceId}`),
    metricEvidenceId: `metric-evidence.test.${evidenceId}`,
    rationale: '测试用已验证自由行动语义证据',
    remediationNeeded: level.endsWith('_failure'),
  };
}

function qualifiedState() {
  const state = createAct3WorldInitialState();
  return {
    ...state,
    actId: stableId.act('act5.new-command'),
    campaign: {
      ...state.campaign,
      metrics: { intelligence: 70, coordination: 70, readiness: 70, standing: 70 },
      actionEvidence: [
        semanticEvidence('act5.communication', 'act5.new-command', 'communication'),
        semanticEvidence('act5.observation', 'act5.new-command', 'observation'),
        semanticEvidence('act5.preparation', 'act5.new-command', 'preparation'),
        semanticEvidence('act1.restraint', 'act1.xinye-trial', 'restraint'),
      ],
    },
  };
}

describe('Bowang deterministic assignment', () => {
  it('selects the highest metric among globally qualified semantic evidence', () => {
    expect(assignBowangDuty(qualifiedState()).dutyId).toBe('duty.act6.signal');
    const liaison = qualifiedState();
    expect(
      assignBowangDuty({
        ...liaison,
        campaign: {
          ...liaison.campaign,
          metrics: { ...liaison.campaign.metrics, intelligence: 78 },
        },
      }).dutyId,
    ).toBe('duty.act6.liaison');
  });

  it('requires positive evidence from the specified act and category, not scene facts', () => {
    const base = qualifiedState();
    const failedCommunication = {
      ...base,
      campaign: {
        ...base.campaign,
        actionEvidence: [
          semanticEvidence(
            'act5.communication-failed',
            'act5.new-command',
            'communication',
            'clear_failure',
          ),
        ],
      },
      facts: {
        ...base.facts,
        'fact.act5.order-verified': true,
        'fact.act5.backup-signal-verified': true,
      },
    };
    expect(assignBowangDuty(failedCommunication).dutyId).toBe('duty.act6.escort');
    expect(
      assignBowangDuty({
        ...base,
        campaign: {
          ...base.campaign,
          actionEvidence: [
            semanticEvidence('act4.communication', 'act4.third-visit', 'communication'),
          ],
        },
      }).dutyId,
    ).toBe('duty.act6.escort');
  });

  it('always falls back to escort when no threshold evidence is qualified', () => {
    expect(assignBowangDuty(createAct3WorldInitialState()).dutyId).toBe('duty.act6.escort');
  });
});

describe('Bowang deterministic settlement', () => {
  it('grades three independently verified duty contributions without defining a route', () => {
    expect(settleBowangDuty([true, true, true], false)).toBe('excellent');
    expect(settleBowangDuty([true, true, true], true)).toBe('success');
    expect(settleBowangDuty([true, true, false], false)).toBe('partial');
    expect(settleBowangDuty([true, false, false], true)).toBe('failed');
  });

  it('contains scene context but no authored route, fact-effect or result table', () => {
    const content = JSON.stringify(ACT6_CAMPAIGN_DEFINITION);
    expect(content).not.toContain('choiceId');
    expect(content).not.toContain('checkpointId');
    expect(content).not.toContain('metricEffects');
    expect(content).not.toContain('contributionFactEffects');
    expect(content).not.toContain('outcome');
  });

  it('uses the rounded mean of intelligence, coordination and readiness for local cost', () => {
    expect(
      bowangLocalCost({ intelligence: 80, coordination: 80, readiness: 79, standing: 0 }),
    ).toBe('controlled');
    expect(
      bowangLocalCost({ intelligence: 65, coordination: 65, readiness: 64, standing: 100 }),
    ).toBe('losses_intact');
    expect(
      bowangLocalCost({ intelligence: 50, coordination: 50, readiness: 49, standing: 100 }),
    ).toBe('obvious_cost');
    expect(
      bowangLocalCost({ intelligence: 49, coordination: 49, readiness: 49, standing: 100 }),
    ).toBe('heavy_disorder');
  });
});
