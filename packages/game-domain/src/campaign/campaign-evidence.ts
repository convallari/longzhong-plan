import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type CampaignSceneHookDefinition,
} from '@longzhong/chapter-content';
import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  parseCampaignEvidenceAssessmentRequest,
  parseCampaignEvidenceAssessmentResponse,
  parseWorldState,
  stableId,
  type CampaignActionEvidence,
  type CampaignEvidenceAssessmentRequest,
  type CampaignEvidenceAssessmentResponse,
  type CampaignEvidenceCategory,
  type CampaignEvidenceLevel,
  type CampaignMetricDelta,
  type CampaignMetricId,
  type RequestId,
  type WorldEvent,
  type WorldState,
} from '@longzhong/contracts';

import { applyCampaignMetricChanges } from './campaign-metrics';
import { campaignHookForScene } from './campaign-hook-progress';
import { playerFacingCampaignParticipationReason } from './campaign-player-language';

const LEVEL_DELTAS: Readonly<Record<CampaignEvidenceLevel, CampaignMetricDelta>> = {
  minor_failure: -3,
  clear_failure: -5,
  severe_failure: -8,
  limited_effective: 3,
  reliable: 5,
  critical_contribution: 8,
};

const CATEGORY_METRICS: Readonly<
  Record<Exclude<CampaignEvidenceCategory, 'remediation'>, CampaignMetricId>
> = {
  observation: 'insight',
  communication: 'coordination',
  preparation: 'execution',
  restraint: 'integrity',
};

function currentHook(
  state: WorldState,
  sceneId: string = state.sceneId,
): CampaignSceneHookDefinition {
  const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId);
  const hook = definition === undefined ? null : campaignHookForScene(definition, sceneId);
  if (hook === null) {
    throw new TypeError('Campaign evidence requires a current scene hook');
  }
  return hook;
}

function completedInteractionSceneId(
  state: WorldState,
  subjectEvents: readonly WorldEvent[],
): string {
  const sceneIds = [
    ...new Set(
      subjectEvents.flatMap((event) =>
        event.sceneContext?.actId === state.actId ? [event.sceneContext.sceneId] : [],
      ),
    ),
  ];
  if (sceneIds.length > 1) {
    throw new TypeError('Campaign evidence interaction crosses multiple scenes');
  }
  return sceneIds[0] ?? state.sceneId;
}

function completedSubjectEvents(state: WorldState, interactionId: string): readonly WorldEvent[] {
  if (state.activeInteraction !== null) {
    throw new TypeError('Campaign evidence requires a complete, inactive interaction');
  }
  const events = state.eventLog.filter(
    (event) => event.interactionId === interactionId && event.visibility === 'character_experience',
  );
  if (!events.some((event) => event.actorId === 'player')) {
    throw new TypeError('Campaign evidence interaction has no player event');
  }
  return events;
}

function visibleSources(
  state: WorldState,
  subjectEvents: readonly WorldEvent[],
): readonly WorldEvent[] {
  const subjects = new Set(subjectEvents.map((event) => event.eventId));
  const visible = state.eventLog.filter((event) => event.visibility === 'character_experience');
  const prior = visible.filter((event) => !subjects.has(event.eventId));
  const retainedPrior = prior.slice(Math.max(0, prior.length - (40 - subjectEvents.length)));
  const retainedIds = new Set([...retainedPrior, ...subjectEvents].map((event) => event.eventId));
  return visible.filter((event) => retainedIds.has(event.eventId));
}

function validateRepairReference(state: WorldState, repairOfRequestId: RequestId | null): void {
  if (repairOfRequestId === null) return;
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.requestId === repairOfRequestId,
  );
  const evidence = state.campaign.actionEvidence.find(
    (item) => item.evidenceId === resolution?.evidenceId,
  );
  if (resolution?.status !== 'accepted' || evidence === undefined || !evidence.remediationNeeded) {
    throw new TypeError('Campaign evidence repair must reference accepted failure evidence');
  }
}

export function buildCampaignEvidenceAssessmentRequest(
  state: WorldState,
  requestIdInput: string,
  interactionId: string,
  repairOfRequestIdInput: string | null = null,
): CampaignEvidenceAssessmentRequest {
  if (state.campaign.actionResolutions.some((item) => item.interactionId === interactionId)) {
    throw new TypeError('Campaign evidence interaction is already resolved');
  }
  const requestId = stableId.request(requestIdInput);
  const repairOfRequestId =
    repairOfRequestIdInput === null ? null : stableId.request(repairOfRequestIdInput);
  validateRepairReference(state, repairOfRequestId);
  const subjects = completedSubjectEvents(state, interactionId);
  const playerEvent = subjects.find((event) => event.actorId === 'player')!;
  if (playerEvent.kind !== 'player_utterance' && playerEvent.kind !== 'player_action') {
    throw new TypeError('Campaign evidence player event has no structured input kind');
  }
  const interactionResultEventIds = subjects
    .filter((event) => event.eventId !== playerEvent.eventId)
    .map((event) => event.eventId);
  const sceneId = completedInteractionSceneId(state, subjects);
  const hook = currentHook(state, sceneId);
  const visible = visibleSources(state, subjects);
  return parseCampaignEvidenceAssessmentRequest({
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId,
    worldRevision: state.revision,
    interactionId,
    actId: state.actId,
    sceneId,
    subjectEventIds: subjects.map((event) => event.eventId),
    playerEventId: playerEvent.eventId,
    playerInputKind: playerEvent.kind,
    interactionResultEventIds,
    dutyIds: state.playerState.dutyIds,
    objective: hook.tension,
    dutyBoundary: hook.authorityBoundary,
    visibleSourceEventIds: visible.map((event) => event.eventId),
    visibleSources: visible.map((event) => ({
      eventId: event.eventId,
      actorId: event.actorId,
      role:
        event.eventId === playerEvent.eventId
          ? ('player_input' as const)
          : interactionResultEventIds.includes(event.eventId)
            ? ('interaction_result' as const)
            : ('context' as const),
      text: event.beats
        .map((beat) => beat.text)
        .join('\n')
        .slice(0, 3_000),
    })),
    repairOfRequestId,
  });
}

function sameCanonicalRequest(
  expected: CampaignEvidenceAssessmentRequest,
  actual: CampaignEvidenceAssessmentRequest,
): boolean {
  return (
    expected.contractVersion === actual.contractVersion &&
    expected.requestId === actual.requestId &&
    expected.worldRevision === actual.worldRevision &&
    expected.interactionId === actual.interactionId &&
    expected.actId === actual.actId &&
    expected.sceneId === actual.sceneId &&
    expected.playerEventId === actual.playerEventId &&
    expected.playerInputKind === actual.playerInputKind &&
    expected.objective === actual.objective &&
    expected.dutyBoundary === actual.dutyBoundary &&
    expected.repairOfRequestId === actual.repairOfRequestId &&
    expected.subjectEventIds.join('\0') === actual.subjectEventIds.join('\0') &&
    expected.interactionResultEventIds.join('\0') === actual.interactionResultEventIds.join('\0') &&
    expected.dutyIds.join('\0') === actual.dutyIds.join('\0') &&
    expected.visibleSourceEventIds.join('\0') === actual.visibleSourceEventIds.join('\0') &&
    expected.visibleSources.every(
      (source, index) =>
        source.eventId === actual.visibleSources[index]?.eventId &&
        source.actorId === actual.visibleSources[index]?.actorId &&
        source.role === actual.visibleSources[index]?.role &&
        source.text === actual.visibleSources[index]?.text,
    )
  );
}

function assertIdListEqual(
  actual: readonly string[],
  expected: readonly string[],
  context: string,
): void {
  if (actual.join('\0') !== expected.join('\0')) {
    throw new TypeError(`${context} does not match committed campaign evidence`);
  }
}

function assertIdempotentReplay(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
  responseInput: unknown,
): void {
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.interactionId === request.interactionId,
  )!;
  if (
    resolution.requestId !== request.requestId ||
    resolution.actId !== request.actId ||
    resolution.resolvedAtRevision !== request.worldRevision + 1
  ) {
    throw new TypeError('Campaign evidence interaction was resolved by another request');
  }
  assertIdListEqual(request.subjectEventIds, resolution.subjectEventIds, 'Replay subject events');
  const response = parseCampaignEvidenceAssessmentResponse(request, responseInput);
  const claim = response.claims[0];
  const evidence = state.campaign.actionEvidence.find(
    (item) => item.evidenceId === resolution.evidenceId,
  );
  const samePersonalCost =
    resolution.personalCost === null && response.personalCost === null
      ? true
      : resolution.personalCost !== null && response.personalCost !== null
        ? resolution.personalCost.severity === response.personalCost.severity &&
          resolution.personalCost.rationale === response.personalCost.rationale &&
          resolution.personalCost.sourceEventIds.join('\0') ===
            response.personalCost.sourceEventIds.join('\0')
        : false;
  if (!samePersonalCost) {
    throw new TypeError('Campaign evidence replay conflicts with its personal cost result');
  }
  if (resolution.status === 'no_effect') {
    const reason = playerFacingCampaignParticipationReason(
      response.noClaimOutcome!,
      response.noClaimReason!,
    );
    if (
      claim !== undefined ||
      reason !== resolution.reason ||
      response.noClaimOutcome !== resolution.participationOutcome
    ) {
      throw new TypeError('Campaign evidence replay conflicts with its no-effect result');
    }
    return;
  }
  const rationale =
    claim === undefined
      ? ''
      : playerFacingCampaignParticipationReason('evidence_accepted', claim.rationale);
  if (
    claim === undefined ||
    evidence === undefined ||
    claim.category !== evidence.category ||
    claim.level !== evidence.level ||
    claim.dutyRelevance !== evidence.dutyRelevance ||
    rationale !== evidence.rationale ||
    claim.remediationNeeded !== evidence.remediationNeeded
  ) {
    throw new TypeError('Campaign evidence replay conflicts with its accepted result');
  }
  assertIdListEqual(claim.sourceEventIds, evidence.sourceEventIds, 'Replay evidence sources');
}

function appendAssessmentResult(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
  text: string,
): { readonly state: WorldState; readonly event: WorldEvent } {
  const revision = state.revision + 1;
  const playerEvent = state.eventLog.find(
    (event) => event.interactionId === request.interactionId && event.actorId === 'player',
  );
  if (playerEvent === undefined) throw new TypeError('Campaign evidence player source is missing');
  const event: WorldEvent = {
    eventId: stableId.domainEvent(`event.world.${revision}`),
    revision,
    occurredAtMs: state.simulationTimeMs,
    kind: 'environment',
    visibility: 'character_experience',
    actorId: 'environment',
    audienceCharacterIds: [],
    actionTag: 'world-action.campaign.evidence-result',
    beats: [{ kind: 'system', phase: 'action_result', text }],
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: request.interactionId,
    rootEventId: playerEvent.eventId,
    turnRole: 'autonomous',
  };
  return {
    event,
    state: parseWorldState({
      ...state,
      revision,
      eventLog: [...state.eventLog, event],
    }),
  };
}

function repairedMetric(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
): CampaignMetricId {
  if (request.repairOfRequestId === null) return 'execution';
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.requestId === request.repairOfRequestId,
  );
  const evidence = state.campaign.actionEvidence.find(
    (item) => item.evidenceId === resolution?.evidenceId,
  );
  const metric = state.campaign.metricEvidence.find(
    (item) => item.evidenceId === evidence?.metricEvidenceId,
  );
  if (metric === undefined || metric.delta >= 0) {
    throw new TypeError('Campaign remediation no longer references negative metric evidence');
  }
  return metric.metricId;
}

function metricForClaim(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
  category: CampaignEvidenceCategory,
): CampaignMetricId {
  return category === 'remediation' ? repairedMetric(state, request) : CATEGORY_METRICS[category];
}

function commitNoEffect(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
  response: CampaignEvidenceAssessmentResponse,
): WorldState {
  const reason = playerFacingCampaignParticipationReason(
    response.noClaimOutcome!,
    response.noClaimReason!,
  );
  const result = appendAssessmentResult(state, request, reason);
  const hook = currentHook(state, request.sceneId);
  return parseWorldState({
    ...result.state,
    characterStates:
      hook.participation === 'player_owned'
        ? result.state.characterStates.map((character) =>
            character.characterId === hook.ownerCharacterId &&
            character.present &&
            character.locationId === result.state.playerState.locationId
              ? {
                  ...character,
                  nextDecisionAtMs: Math.min(
                    character.nextDecisionAtMs,
                    result.state.simulationTimeMs,
                  ),
                }
              : character,
          )
        : result.state.characterStates,
    campaign: {
      ...result.state.campaign,
      actionResolutions: [
        ...result.state.campaign.actionResolutions,
        {
          resolutionId: `action-resolution.campaign.${result.state.revision}`,
          actId: state.actId,
          opportunityId: hook.hookId,
          interactionId: request.interactionId,
          requestId: request.requestId,
          status: 'no_effect',
          subjectEventIds: request.subjectEventIds,
          resultEventId: result.event.eventId,
          evidenceId: null,
          reason,
          participationOutcome: response.noClaimOutcome!,
          personalCost: response.personalCost,
          resolvedAtRevision: result.state.revision,
        },
      ],
    },
  });
}

function commitClaim(
  state: WorldState,
  request: CampaignEvidenceAssessmentRequest,
  response: CampaignEvidenceAssessmentResponse,
): WorldState {
  const claim = response.claims[0]!;
  const reason = playerFacingCampaignParticipationReason('evidence_accepted', claim.rationale);
  const hook = currentHook(state, request.sceneId);
  if (claim.category === 'remediation' && request.repairOfRequestId === null) {
    throw new TypeError('Campaign remediation must reference prior failure evidence');
  }
  const result = appendAssessmentResult(state, request, reason);
  const metricEvidenceId = `metric-evidence.campaign.${result.state.revision}`;
  const evidenceId = `action-evidence.campaign.${result.state.revision}`;
  const withMetric = applyCampaignMetricChanges(result.state, result.event.eventId, [
    {
      evidenceId: metricEvidenceId,
      metricId: metricForClaim(state, request, claim.category),
      delta: LEVEL_DELTAS[claim.level],
      reason: reason.slice(0, 180),
    },
  ]);
  const evidence: CampaignActionEvidence = {
    evidenceId,
    actId: state.actId,
    opportunityId: hook.hookId,
    interactionId: request.interactionId,
    category: claim.category,
    level: claim.level,
    dutyRelevance: claim.dutyRelevance,
    sourceEventIds: claim.sourceEventIds,
    resultEventId: result.event.eventId,
    metricEvidenceId,
    rationale: reason,
    remediationNeeded: claim.remediationNeeded,
  };
  const completesPlayerOwnedHook =
    hook.participation === 'player_owned' && claim.dutyRelevance !== 'supporting';
  return parseWorldState({
    ...withMetric,
    campaign: {
      ...withMetric.campaign,
      completedOpportunityIds: completesPlayerOwnedHook
        ? [...new Set([...withMetric.campaign.completedOpportunityIds, hook.hookId])]
        : withMetric.campaign.completedOpportunityIds,
      actionEvidence: [...withMetric.campaign.actionEvidence, evidence],
      actionResolutions: [
        ...withMetric.campaign.actionResolutions,
        {
          resolutionId: `action-resolution.campaign.${withMetric.revision}`,
          actId: state.actId,
          opportunityId: evidence.opportunityId,
          interactionId: request.interactionId,
          requestId: request.requestId,
          status: 'accepted',
          subjectEventIds: request.subjectEventIds,
          resultEventId: result.event.eventId,
          evidenceId,
          reason,
          participationOutcome: 'evidence_accepted',
          personalCost: response.personalCost,
          resolvedAtRevision: withMetric.revision,
        },
      ],
    },
  });
}

export function commitCampaignEvidenceAssessment(
  state: WorldState,
  requestInput: unknown,
  responseInput: unknown,
): WorldState {
  const request = parseCampaignEvidenceAssessmentRequest(requestInput);
  const existing = state.campaign.actionResolutions.find(
    (item) => item.interactionId === request.interactionId,
  );
  if (existing !== undefined) {
    assertIdempotentReplay(state, request, responseInput);
    return state;
  }
  const canonical = buildCampaignEvidenceAssessmentRequest(
    state,
    request.requestId,
    request.interactionId,
    request.repairOfRequestId,
  );
  if (!sameCanonicalRequest(canonical, request)) {
    throw new TypeError('Campaign evidence request no longer matches canonical world state');
  }
  const response = parseCampaignEvidenceAssessmentResponse(request, responseInput);
  return response.claims.length === 0
    ? commitNoEffect(state, request, response)
    : commitClaim(state, request, response);
}
