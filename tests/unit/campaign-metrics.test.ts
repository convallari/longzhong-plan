import { describe, expect, it } from 'vitest';

import { parseWorldState } from '../../packages/contracts/src/index';
import {
  applyCampaignMetricChanges,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function withSourceEvent() {
  const state = createAct3WorldInitialState();
  const sourceEvent = {
    eventId: 'event.metric.1',
    revision: 1,
    occurredAtMs: 1_000,
    kind: 'player_action' as const,
    visibility: 'character_experience' as const,
    actorId: 'player' as const,
    audienceCharacterIds: [],
    actionTag: 'world-action.test.metric',
    beats: [{ kind: 'player_input' as const, phase: 'current_scene' as const, text: '核验军情。' }],
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'player_input' as const,
  };
  return parseWorldState({ ...state, revision: 1, eventLog: [sourceEvent] });
}

describe('campaign metric evidence', () => {
  it('applies exact allowed changes, clamps values and stays idempotent by evidence id', () => {
    const initial = withSourceEvent();
    const once = applyCampaignMetricChanges(initial, 'event.metric.1', [
      {
        evidenceId: 'metric-evidence.test.intelligence',
        metricId: 'intelligence',
        delta: 5,
        reason: '核验来源后准确复命',
      },
    ]);
    const twice = applyCampaignMetricChanges(once, 'event.metric.1', [
      {
        evidenceId: 'metric-evidence.test.intelligence',
        metricId: 'intelligence',
        delta: 5,
        reason: '核验来源后准确复命',
      },
    ]);

    expect(once.campaign.metrics.intelligence).toBe(55);
    expect(once.campaign.metricEvidence[0]).toMatchObject({ delta: 5, resultingValue: 55 });
    expect(twice).toEqual(once);
  });

  it('rejects non-standard deltas and more than one public standing settlement per act', () => {
    const initial = withSourceEvent();
    expect(() =>
      applyCampaignMetricChanges(initial, 'event.metric.1', [
        {
          evidenceId: 'metric-evidence.test.invalid',
          metricId: 'readiness',
          delta: 4 as 3,
          reason: '非法变化',
        },
      ]),
    ).toThrow(/±3|delta/i);
    const settled = applyCampaignMetricChanges(initial, 'event.metric.1', [
      {
        evidenceId: 'metric-evidence.test.standing',
        metricId: 'standing',
        delta: 3,
        reason: '刘备当众认可如实报告',
      },
    ]);
    expect(() =>
      applyCampaignMetricChanges(settled, 'event.metric.1', [
        {
          evidenceId: 'metric-evidence.test.standing-again',
          metricId: 'standing',
          delta: 3,
          reason: '重复公开评价',
        },
      ]),
    ).toThrow(/standing.*once/i);
  });

  it('allows remediation without deleting the original failure evidence', () => {
    const failed = applyCampaignMetricChanges(withSourceEvent(), 'event.metric.1', [
      {
        evidenceId: 'metric-evidence.test.failure',
        metricId: 'coordination',
        delta: -5,
        reason: '传令遗漏备用信号',
      },
    ]);
    const repaired = applyCampaignMetricChanges(failed, 'event.metric.1', [
      {
        evidenceId: 'metric-evidence.test.repair',
        metricId: 'coordination',
        delta: 3,
        reason: '追送并确认备用信号',
      },
    ]);

    expect(repaired.campaign.metrics.coordination).toBe(48);
    expect(repaired.campaign.metricEvidence.map((item) => item.delta)).toEqual([-5, 3]);
  });
});
