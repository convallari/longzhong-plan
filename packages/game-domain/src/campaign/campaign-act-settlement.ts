import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_CHARACTER_CONTINUITY,
  SIX_ACT_HISTORY_ATTRACTORS,
  characterContinuityProfile,
  type CampaignActDefinition,
} from '@longzhong/chapter-content';
import {
  parseWorldState,
  stableId,
  type CampaignActionEvidence,
  type NarrativeSummaryFact,
  type WorldEvent,
  type WorldState,
} from '@longzhong/contracts';

import { campaignActOpportunitiesComplete } from './campaign-opportunity-progress';

import { assignBowangDuty, bowangLocalCost, settleBowangDuty } from './bowang-settlement';
import { applyCampaignMetricChanges } from './campaign-metrics';

const METRIC_LABELS = {
  intelligence: '情报',
  coordination: '协同',
  readiness: '战备',
  standing: '声望',
} as const;

const EVIDENCE_VALUE = {
  minor_failure: -3,
  clear_failure: -5,
  severe_failure: -8,
  limited_effective: 3,
  reliable: 5,
  critical_contribution: 8,
} as const;

function characterName(characterId: string): string {
  return characterContinuityProfile(characterId)?.displayName ?? '本幕负责人';
}

function actEvidence(state: WorldState, definition: CampaignActDefinition) {
  return state.campaign.actionEvidence.filter((entry) => entry.actId === definition.actId);
}

function evidenceNet(evidence: readonly CampaignActionEvidence[]) {
  return evidence.reduce((sum, entry) => sum + EVIDENCE_VALUE[entry.level], 0);
}

function hasSuccessfulRemediation(evidence: readonly CampaignActionEvidence[]) {
  return evidence.some(
    (entry) => entry.category === 'remediation' && EVIDENCE_VALUE[entry.level] > 0,
  );
}

function standardSettlementFacts(
  state: WorldState,
  definition: CampaignActDefinition,
): readonly NarrativeSummaryFact[] {
  const evidence = actEvidence(state, definition);
  const net = evidenceNet(evidence);
  const hadFailure = evidence.some((entry) => EVIDENCE_VALUE[entry.level] < 0);
  const repaired = hadFailure && hasSuccessfulRemediation(evidence);
  const dutyResult =
    evidence.length === 0
      ? '未留下可核验的个人职责贡献'
      : net >= 8
        ? repaired
          ? '经补救后可靠完成'
          : '可靠完成'
        : net >= 0
          ? '部分完成'
          : '存在明确失职';
  const cost =
    evidence.length === 0
      ? '个人行动没有形成额外可核验代价'
      : net >= 8
        ? '代价受控'
        : net >= 0
          ? '留下可恢复的局部代价'
          : '造成已经发生的实际代价';
  return [
    {
      sourceId: definition.settlement.dutyResultSourceId,
      category: 'duty_result',
      text: `本幕职责${dutyResult}。`,
      required: true,
    },
    {
      sourceId: definition.settlement.costSourceId,
      category: 'cost',
      text: `本幕${cost}。`,
      required: true,
    },
  ];
}

const DUTY_RESULT_TEXT = {
  excellent: '职责范围内留下三项以上可靠贡献且未需补救，职责评定为优秀',
  success: '职责范围内的缺口经补救后完成，职责评定为成功',
  partial: '职责范围内留下两项有效贡献，职责评定为部分完成',
  failed: '职责范围内只留下零至一项有效贡献，职责评定为失败',
} as const;

const LOCAL_COST_TEXT = {
  controlled: '博望局部代价受控',
  losses_intact: '博望局部有损但阵脚完整',
  obvious_cost: '博望局部付出明显代价',
  heavy_disorder: '博望局部失序、代价沉重',
} as const;

function bowangResult(state: WorldState, definition: CampaignActDefinition) {
  const evidence = actEvidence(state, definition);
  const positive = evidence.filter(
    (entry) => entry.category !== 'remediation' && EVIDENCE_VALUE[entry.level] > 0,
  ).length;
  const usedRemediation = hasSuccessfulRemediation(evidence);
  return settleBowangDuty([positive >= 1, positive >= 2, positive >= 3], usedRemediation);
}

function bowangSettlementFacts(
  state: WorldState,
  definition: CampaignActDefinition,
): readonly NarrativeSummaryFact[] {
  const result = state.facts['fact.act6.duty-result'] as keyof typeof DUTY_RESULT_TEXT;
  const cost = state.facts['fact.act6.local-cost'] as keyof typeof LOCAL_COST_TEXT;
  return [
    {
      sourceId: definition.settlement.dutyResultSourceId,
      category: 'duty_result',
      text: `${DUTY_RESULT_TEXT[result]}。`,
      required: true,
    },
    {
      sourceId: definition.settlement.costSourceId,
      category: 'cost',
      text: `${LOCAL_COST_TEXT[cost]}。`,
      required: true,
    },
  ];
}

function milestoneSummaryFact(
  state: WorldState,
  definition: CampaignActDefinition,
): NarrativeSummaryFact {
  const progress = state.attractors.find(
    (item) => item.attractorId === definition.exitAttractorId,
  )!;
  if (progress.status !== 'satisfied' || progress.satisfiedByEventId === null) {
    throw new Error('Campaign act exit milestone is not satisfied');
  }
  return {
    sourceId: `summary-source.${definition.actId}.milestone`,
    category: 'milestone',
    text: definition.milestoneText,
    required: true,
  };
}

function hardNodeSummaryFacts(
  state: WorldState,
  definition: CampaignActDefinition,
): readonly NarrativeSummaryFact[] {
  return SIX_ACT_HISTORY_ATTRACTORS.filter(
    (attractor) => attractor.actId === definition.actId && attractor.strength === 'hard',
  ).map((attractor) => {
    const progress = state.attractors.find((item) => item.attractorId === attractor.attractorId);
    if (progress?.status !== 'satisfied' || progress.satisfiedByEventId === null) {
      throw new Error('Campaign hard historical node is not satisfied');
    }
    const publicVictorySourceId = definition.settlement.publicVictorySourceId;
    return {
      sourceId:
        attractor.attractorId === definition.exitAttractorId && publicVictorySourceId !== null
          ? publicVictorySourceId
          : `summary-source.${attractor.attractorId.replace('attractor.', '')}.hard-node`,
      category: 'hard_node' as const,
      text: `${attractor.label}已经发生；具体过程、代价与亲卫个人结果仍分别据实结算。`,
      required: true,
    };
  });
}

function summaryFacts(
  state: WorldState,
  definition: CampaignActDefinition,
): readonly NarrativeSummaryFact[] {
  const contributions = actEvidence(state, definition).map((entry) => ({
    sourceId: entry.evidenceId.replace('action-evidence.', 'summary-source.contribution.'),
    category: 'player_contribution' as const,
    text: entry.rationale,
    required: true,
  }));
  const metrics = state.campaign.metricEvidence
    .filter((entry) => entry.actId === state.actId)
    .map((entry) => ({
      sourceId: entry.evidenceId.replace('metric-evidence.', 'summary-source.metric.'),
      category: 'metric_change' as const,
      text: `${entry.reason}：${METRIC_LABELS[entry.metricId]}${entry.delta > 0 ? '+' : ''}${entry.delta}，变化后${entry.resultingValue}。`,
      required: true,
    }));
  const settlement =
    definition.settlement.kind === 'bowang'
      ? bowangSettlementFacts(state, definition)
      : standardSettlementFacts(state, definition);
  return [
    milestoneSummaryFact(state, definition),
    ...hardNodeSummaryFacts(state, definition),
    ...contributions,
    ...metrics,
    ...settlement,
    {
      sourceId: `summary-source.${definition.actId}.completion-event`,
      category: 'public_evaluation',
      text: `${characterName(definition.publicEvaluationOwnerId)}已依据本幕实际行动证据作出公开评定。`,
      required: false,
    },
  ];
}

function standingDelta(state: WorldState, definition: CampaignActDefinition): -5 | 3 | 5 {
  const net = evidenceNet(actEvidence(state, definition));
  return net >= 15 ? 5 : net >= 0 ? 3 : -5;
}

function publicEvaluationEvent(state: WorldState, definition: CampaignActDefinition): WorldEvent {
  const revision = state.revision + 1;
  return {
    eventId: stableId.domainEvent(`event.world.${revision}`),
    revision,
    occurredAtMs: state.simulationTimeMs + 30_000,
    kind: 'npc_action',
    visibility: 'character_experience',
    actorId: stableId.character(definition.publicEvaluationOwnerId),
    audienceCharacterIds: [],
    actionTag: `world-action.${definition.actId}.public-evaluation`,
    beats: [
      {
        kind: 'system',
        phase: 'action_result',
        text: `${characterName(definition.publicEvaluationOwnerId)}依据本幕实际行动证据完成公开评定。`,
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
    turnRole: 'autonomous',
  };
}

function recordEvaluationMemory(state: WorldState, event: WorldEvent) {
  return state.characterStates.map((character) =>
    character.present
      ? {
          ...character,
          memoryEventIds: [...new Set([...character.memoryEventIds, event.eventId])],
        }
      : character,
  );
}

function bowangFacts(state: WorldState, definition: CampaignActDefinition) {
  return {
    'fact.act6.duty-result': bowangResult(state, definition),
    'fact.act6.local-cost': bowangLocalCost(state.campaign.metrics),
    'fact.act6.public-victory': true,
  };
}

export function completeCampaignAct(
  definition: CampaignActDefinition,
  state: WorldState,
): WorldState {
  const actAttractorIds = SIX_ACT_HISTORY_ATTRACTORS.filter(
    (item) => item.actId === definition.actId,
  ).map((item) => item.attractorId);
  if (
    actAttractorIds.some(
      (attractorId) =>
        state.attractors.find((item) => item.attractorId === attractorId)?.status !== 'satisfied',
    )
  ) {
    throw new Error('Campaign act still has pending historical milestones');
  }
  if (
    definition.sceneHookId === undefined &&
    !campaignActOpportunitiesComplete(definition, state)
  ) {
    throw new Error('Campaign act still has pending structured opportunities');
  }
  const exit = state.attractors.find((item) => item.attractorId === definition.exitAttractorId);
  if (exit?.status !== 'satisfied' || exit.satisfiedByEventId === null) {
    throw new Error('Campaign act exit milestone has not occurred in the world');
  }
  if (state.activeInteraction !== null) throw new Error('Campaign interaction is incomplete');
  if (state.campaign.actSummaries.some((summary) => summary.actId === state.actId)) return state;
  const evaluationEvent = publicEvaluationEvent(state, definition);
  let next = parseWorldState({
    ...state,
    revision: evaluationEvent.revision,
    simulationTimeMs: evaluationEvent.occurredAtMs,
    facts: {
      ...state.facts,
      [`fact.${definition.actId}.completed`]: true,
      ...(definition.settlement.kind === 'bowang' ? bowangFacts(state, definition) : {}),
    },
    eventLog: [...state.eventLog, evaluationEvent],
    characterStates: recordEvaluationMemory(state, evaluationEvent),
  });
  next = applyCampaignMetricChanges(next, evaluationEvent.eventId, [
    {
      evidenceId: `metric-evidence.${definition.actId}.standing`,
      metricId: 'standing',
      delta: standingDelta(state, definition),
      reason: `${characterName(definition.publicEvaluationOwnerId)}依据本幕公开行动证据作出评定`,
    },
  ]);
  return parseWorldState({
    ...next,
    campaign: {
      ...next.campaign,
      actSummaries: [
        ...next.campaign.actSummaries,
        {
          actId: next.actId,
          startedAtMs: next.campaign.actStartedAtMs,
          completedAtMs: next.simulationTimeMs,
          facts: summaryFacts(next, definition),
          status: 'pending',
          text: null,
          citedSourceIds: [],
        },
      ],
      completionStatus:
        definition.ordinal === SIX_ACT_CAMPAIGN_DEFINITIONS.length
          ? 'biography_pending'
          : next.campaign.completionStatus,
    },
  });
}

export function enterCampaignAct(definition: CampaignActDefinition, state: WorldState): WorldState {
  const intentions = SIX_ACT_CHARACTER_CONTINUITY.find((item) => item.actId === definition.actId);
  const assigned =
    definition.entryAssignment.kind === 'bowang_deterministic' ? assignBowangDuty(state) : null;
  return parseWorldState({
    ...state,
    actId: definition.actId,
    sceneId: definition.entrySceneId,
    playerState: {
      ...state.playerState,
      locationId: definition.entryLocationId,
      dutyIds: [assigned?.dutyId ?? definition.entryDutyId],
    },
    characterStates: state.characterStates.map((character) => {
      const present = definition.participantCharacterIds.includes(character.characterId);
      const entry = intentions?.characters.find(
        (item) => item.characterId === character.characterId,
      );
      return {
        ...character,
        present,
        locationId: present ? definition.entryLocationId : character.locationId,
        intentions: [
          ...character.intentions.map((intention) =>
            intention.status === 'active'
              ? { ...intention, status: 'fulfilled' as const }
              : intention,
          ),
          ...(entry?.entryIntentions ?? []).map((summary, index) => ({
            intentionId: `intention.${definition.actId}.${character.characterId}.${index + 1}`,
            summary,
            urgency: index === 0 ? ('high' as const) : ('normal' as const),
            status: 'active' as const,
            sourceEventId: null,
          })),
        ],
        nextDecisionAtMs: present ? 3_000 : 86_400_000,
      };
    }),
    attractors: [
      ...state.attractors,
      ...SIX_ACT_HISTORY_ATTRACTORS.filter(
        (item) =>
          item.actId === definition.actId &&
          !state.attractors.some((existing) => existing.attractorId === item.attractorId),
      ).map((item) => ({
        attractorId: item.attractorId,
        status: 'pending' as const,
        pressure: 0,
        satisfiedByEventId: null,
      })),
    ],
    facts: {
      ...state.facts,
      ...(assigned === null
        ? {}
        : {
            'fact.act6.assigned-duty': assigned.dutyId,
            'fact.act6.assignment-reason': assigned.reason,
          }),
    },
    activeInteraction: null,
    interactionObligations: state.interactionObligations.map((item) =>
      item.status === 'open' ? { ...item, status: 'expired' as const } : item,
    ),
    campaign: {
      ...state.campaign,
      actStartedAtMs: state.simulationTimeMs,
      crossActDutyIds: [
        ...state.campaign.crossActDutyIds,
        ...(assigned === null ? [] : [stableId.duty(assigned.dutyId)]),
      ].filter((id, index, values) => values.indexOf(id) === index),
    },
  });
}
