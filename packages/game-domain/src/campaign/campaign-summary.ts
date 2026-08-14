import {
  NARRATIVE_SUMMARY_CONTRACT_VERSION,
  parseNarrativeSummaryRequest,
  parseNarrativeSummaryResponse,
  parseWorldState,
  type NarrativeSummaryRequest,
  type NarrativeSummaryResponse,
  type WorldState,
} from '@longzhong/contracts';

export function buildActRecapRequest(state: WorldState, actId: string): NarrativeSummaryRequest {
  const summary = state.campaign.actSummaries.find((item) => item.actId === actId);
  if (summary === undefined) throw new RangeError('Campaign act summary facts are unavailable');
  if (summary.status === 'ready') throw new Error('Campaign act recap is already written');
  return parseNarrativeSummaryRequest({
    contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
    requestId: `request.summary.${actId}.${state.revision}`,
    kind: 'act_recap',
    actId,
    facts: summary.facts,
    targetMinChars: 100,
    targetMaxChars: 180,
    style: 'third_person_concise_biography',
  });
}

export function commitActRecap(
  state: WorldState,
  request: NarrativeSummaryRequest,
  responseInput: unknown,
): WorldState {
  if (request.kind !== 'act_recap' || request.actId === null) {
    throw new TypeError('Campaign recap request is invalid');
  }
  const existing = state.campaign.actSummaries.find((summary) => summary.actId === request.actId);
  if (existing?.status === 'ready') return state;
  const canonicalRequest = buildActRecapRequest(state, request.actId);
  if (JSON.stringify(request) !== JSON.stringify(canonicalRequest)) {
    throw new TypeError('Campaign recap request does not match frozen local facts');
  }
  const response = parseNarrativeSummaryResponse(canonicalRequest, responseInput);
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      actSummaries: state.campaign.actSummaries.map((summary) =>
        summary.actId === request.actId
          ? {
              ...summary,
              status: 'ready',
              text: response.text,
              citedSourceIds: response.citedSourceIds,
            }
          : summary,
      ),
    },
  });
}

export function markActRecapFailed(state: WorldState, actId: string): WorldState {
  if (!state.campaign.actSummaries.some((summary) => summary.actId === actId)) {
    throw new RangeError('Campaign act summary facts are unavailable');
  }
  if (state.campaign.actSummaries.find((summary) => summary.actId === actId)?.status === 'ready') {
    return state;
  }
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      actSummaries: state.campaign.actSummaries.map((summary) =>
        summary.actId === actId
          ? { ...summary, status: 'failed', text: null, citedSourceIds: [] }
          : summary,
      ),
    },
  });
}

export function buildCampaignBiographyRequest(state: WorldState): NarrativeSummaryRequest {
  if (state.campaign.biography.status === 'ready') {
    throw new Error('Campaign biography is already written');
  }
  if (state.campaign.actSummaries.length !== 6) {
    throw new Error('Campaign biography requires six act summaries');
  }
  if (state.campaign.actSummaries.some((summary) => summary.status !== 'ready')) {
    throw new Error('Campaign biography requires every act recap to be ready');
  }
  return parseNarrativeSummaryRequest({
    contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
    requestId: `request.summary.campaign.${state.revision}`,
    kind: 'campaign_biography',
    actId: null,
    facts: state.campaign.actSummaries.flatMap((summary) => summary.facts),
    targetMinChars: 700,
    targetMaxChars: 1_000,
    style: 'third_person_concise_biography',
  });
}

export function commitCampaignBiography(
  state: WorldState,
  request: NarrativeSummaryRequest,
  responseInput: unknown,
): WorldState {
  if (request.kind !== 'campaign_biography') throw new TypeError('Biography request is invalid');
  if (state.campaign.biography.status === 'ready') return state;
  const canonicalRequest = buildCampaignBiographyRequest(state);
  if (JSON.stringify(request) !== JSON.stringify(canonicalRequest)) {
    throw new TypeError('Biography request does not match frozen local facts');
  }
  const response: NarrativeSummaryResponse = parseNarrativeSummaryResponse(
    canonicalRequest,
    responseInput,
  );
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      biography: {
        status: 'ready',
        text: response.text,
        citedSourceIds: response.citedSourceIds,
      },
      completionStatus: 'completed',
    },
  });
}

export function markCampaignBiographyFailed(state: WorldState): WorldState {
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      biography: { status: 'failed', text: null, citedSourceIds: [] },
      completionStatus: 'biography_pending',
    },
  });
}
