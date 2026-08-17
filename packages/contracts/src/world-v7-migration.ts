import { parseCampaignActionEvidence } from './campaign-action-state';
import type { CampaignEvidenceCategory } from './campaign-evidence-assessment';
import { WORLD_STATE_SCHEMA_VERSION, type WorldState } from './world';
import type { CampaignMetricDelta, CampaignMetricId } from './world-campaign';
import { parseWorldState } from './world-state';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

const LEGACY_METRIC_IDS = ['intelligence', 'coordination', 'readiness', 'standing'] as const;
type LegacyMetricId = (typeof LEGACY_METRIC_IDS)[number];

interface LegacyMetricEvidence {
  readonly evidenceId: string;
  readonly metricId: LegacyMetricId;
  readonly actId: string;
  readonly sourceEventId: string;
  readonly delta: CampaignMetricDelta;
  readonly reason: string;
  readonly resultingValue: number;
}

const CATEGORY_METRICS: Readonly<
  Record<Exclude<CampaignEvidenceCategory, 'remediation'>, CampaignMetricId>
> = {
  observation: 'insight',
  preparation: 'execution',
  communication: 'coordination',
  restraint: 'integrity',
};

function legacyMetricEvidence(value: unknown): readonly LegacyMetricEvidence[] {
  return readArray(value, 'WorldStateV7.campaign.metricEvidence', { maxLength: 10_000 }).map(
    (item, index) => {
      const context = `WorldStateV7.campaign.metricEvidence[${index}]`;
      const object = readObject(item, context);
      assertExactKeys(
        object,
        ['evidenceId', 'metricId', 'actId', 'sourceEventId', 'delta', 'reason', 'resultingValue'],
        context,
      );
      const delta = readInteger(object.delta, `${context}.delta`);
      if (![-8, -5, -3, 3, 5, 8].includes(delta)) {
        throw new RangeError(`${context}.delta must use ±3, ±5 or ±8`);
      }
      return {
        evidenceId: readString(object.evidenceId, `${context}.evidenceId`),
        metricId: readEnum(object.metricId, LEGACY_METRIC_IDS, `${context}.metricId`),
        actId: readString(object.actId, `${context}.actId`),
        sourceEventId: readString(object.sourceEventId, `${context}.sourceEventId`),
        delta: delta as CampaignMetricDelta,
        reason: readString(object.reason, `${context}.reason`, { maxLength: 180 }),
        resultingValue: readInteger(object.resultingValue, `${context}.resultingValue`, {
          min: 0,
          max: 100,
        }),
      };
    },
  );
}

function validateLegacyMetricChain(
  metricsValue: unknown,
  evidence: readonly LegacyMetricEvidence[],
): void {
  const metrics = readObject(metricsValue, 'WorldStateV7.campaign.metrics');
  assertExactKeys(metrics, LEGACY_METRIC_IDS, 'WorldStateV7.campaign.metrics');
  const running: Record<LegacyMetricId, number> = {
    intelligence: 50,
    coordination: 50,
    readiness: 50,
    standing: 50,
  };
  for (const entry of evidence) {
    const next = Math.max(0, Math.min(100, running[entry.metricId] + entry.delta));
    if (next !== entry.resultingValue) {
      throw new TypeError('WorldStateV7 campaign metric evidence has an invalid resulting value');
    }
    running[entry.metricId] = next;
  }
  for (const metricId of LEGACY_METRIC_IDS) {
    if (
      readInteger(metrics[metricId], `WorldStateV7.campaign.metrics.${metricId}`, {
        min: 0,
        max: 100,
      }) !== running[metricId]
    ) {
      throw new TypeError('WorldStateV7 campaign metrics do not match their evidence chain');
    }
  }
}

function isLegacySilenceEvent(state: Record<string, unknown>, sourceEventId: string): boolean {
  return readArray(state.eventLog, 'WorldStateV7.eventLog', { maxLength: 10_000 }).some((item) => {
    const event = readObject(item, 'WorldStateV7.eventLog[]');
    return (
      event.eventId === sourceEventId && event.actionTag === 'world-action.player.response-timeout'
    );
  });
}

function mappedMetricId(
  state: Record<string, unknown>,
  entry: LegacyMetricEvidence,
  category: CampaignEvidenceCategory | undefined,
): CampaignMetricId | null {
  if (category === 'remediation') {
    throw new TypeError('WorldStateV7 remediation evidence cannot be migrated reliably');
  }
  if (category !== undefined) return CATEGORY_METRICS[category];
  if (entry.metricId === 'standing' || isLegacySilenceEvent(state, entry.sourceEventId))
    return null;
  throw new TypeError('WorldStateV7 metric evidence has no traceable action category');
}

export function migrateWorldStateV7(value: unknown): WorldState {
  const state = readObject(value, 'WorldStateV7');
  const version = readInteger(state.schemaVersion, 'WorldStateV7.schemaVersion');
  if (version !== 7) throw new RangeError(`Unsupported WorldState migration version: ${version}`);
  const campaign = readObject(state.campaign, 'WorldStateV7.campaign');
  const evidence = legacyMetricEvidence(campaign.metricEvidence ?? []);
  validateLegacyMetricChain(campaign.metrics, evidence);
  const actionEvidence = parseCampaignActionEvidence(campaign.actionEvidence ?? []);
  const categoryByMetricEvidenceId = new Map(
    actionEvidence.map((entry) => [entry.metricEvidenceId, entry.category]),
  );
  const metrics: Record<CampaignMetricId, number> = {
    insight: 50,
    execution: 50,
    coordination: 50,
    integrity: 50,
  };
  const migratedEvidence = evidence.flatMap((entry) => {
    const metricId = mappedMetricId(state, entry, categoryByMetricEvidenceId.get(entry.evidenceId));
    if (metricId === null) return [];
    metrics[metricId] = Math.max(0, Math.min(100, metrics[metricId] + entry.delta));
    return [{ ...entry, metricId, resultingValue: metrics[metricId] }];
  });
  const pending = campaign.pendingPlayerResponse;
  const migratedCampaign: Record<string, unknown> = {
    ...campaign,
    metrics,
    metricEvidence: migratedEvidence,
    pendingPlayerResponse:
      pending === undefined || pending === null
        ? null
        : {
            ...readObject(pending, 'WorldStateV7.campaign.pendingPlayerResponse'),
            ownership: 'ambient',
          },
    completedOpportunityIds: campaign.completedOpportunityIds ?? [],
  };
  Reflect.deleteProperty(migratedCampaign, 'playerSilenceCount');
  Reflect.deleteProperty(migratedCampaign, 'timedOutDutyOpportunityIds');
  return parseWorldState({
    ...state,
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    campaign: migratedCampaign,
  });
}
