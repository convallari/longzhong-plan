import {
  CAMPAIGN_METRIC_DELTAS,
  parseStableId,
  parseWorldState,
  stableId,
  type CampaignMetricDelta,
  type CampaignMetricId,
  type WorldState,
} from '@longzhong/contracts';

export interface CampaignMetricChange {
  readonly evidenceId: string;
  readonly metricId: CampaignMetricId;
  readonly delta: CampaignMetricDelta;
  readonly reason: string;
}

function validChange(change: CampaignMetricChange): CampaignMetricChange {
  parseStableId<string>(change.evidenceId, 'CampaignMetricChange.evidenceId');
  if (!(CAMPAIGN_METRIC_DELTAS as readonly number[]).includes(change.delta)) {
    throw new RangeError('Campaign metric delta must use ±3, ±5 or ±8');
  }
  const reason = change.reason.trim();
  if (reason.length === 0 || reason.length > 180) {
    throw new RangeError('Campaign metric reason must contain 1-180 characters');
  }
  return { ...change, reason };
}

export function applyCampaignMetricChanges(
  state: WorldState,
  sourceEventIdInput: string,
  changesInput: readonly CampaignMetricChange[],
): WorldState {
  const sourceEventId = stableId.domainEvent(sourceEventIdInput);
  if (!state.eventLog.some((event) => event.eventId === sourceEventId)) {
    throw new TypeError('Campaign metric source event is unknown');
  }
  const existing = new Map(state.campaign.metricEvidence.map((entry) => [entry.evidenceId, entry]));
  for (const input of changesInput.map(validChange)) {
    const prior = existing.get(input.evidenceId);
    if (
      prior !== undefined &&
      (prior.metricId !== input.metricId ||
        prior.delta !== input.delta ||
        prior.reason !== input.reason ||
        prior.sourceEventId !== sourceEventId)
    ) {
      throw new TypeError('Campaign metric evidence replay conflicts with the committed payload');
    }
  }
  const changes = changesInput
    .map(validChange)
    .filter((change) => !existing.has(change.evidenceId));
  if (changes.length === 0) return state;
  const inputIds = changes.map((change) => change.evidenceId);
  if (new Set(inputIds).size !== inputIds.length) {
    throw new TypeError('Campaign metric evidence ids must be unique');
  }
  const priorStandingSettlement = state.campaign.metricEvidence.some(
    (entry) => entry.actId === state.actId && entry.metricId === 'standing',
  );
  const standingChanges = changes.filter((change) => change.metricId === 'standing');
  if (standingChanges.length > 1 || (priorStandingSettlement && standingChanges.length > 0)) {
    throw new TypeError('Campaign standing may settle only once per act');
  }
  const metrics = { ...state.campaign.metrics };
  const additions = changes.map((change) => {
    metrics[change.metricId] = Math.max(0, Math.min(100, metrics[change.metricId] + change.delta));
    return {
      ...change,
      actId: state.actId,
      sourceEventId,
      resultingValue: metrics[change.metricId],
    };
  });
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      metrics,
      metricEvidence: [...state.campaign.metricEvidence, ...additions],
    },
  });
}
