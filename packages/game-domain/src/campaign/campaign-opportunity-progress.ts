import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type CampaignActDefinition,
  type CampaignSceneOpportunityDefinition,
} from '@longzhong/chapter-content';
import { parseWorldState, type WorldState } from '@longzhong/contracts';

export function campaignOpportunityCompleted(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition,
): boolean {
  return state.campaign.completedOpportunityIds.includes(opportunity.opportunityId);
}

export function campaignOpportunityHasPlayerResolution(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition,
): boolean {
  return state.campaign.actionEvidence.some(
    (evidence) =>
      evidence.opportunityId === opportunity.opportunityId &&
      evidence.dutyRelevance !== 'supporting',
  );
}

export function campaignActOpportunitiesComplete(
  definition: CampaignActDefinition,
  state: WorldState,
): boolean {
  return definition.opportunities.every((opportunity) =>
    campaignOpportunityCompleted(state, opportunity),
  );
}

export function normalizeLegacyCampaignOpportunityProgress(state: WorldState): WorldState {
  const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId);
  if (definition === undefined || definition.sceneHookId !== undefined) return state;
  const currentIndex = definition.opportunities.findIndex(
    (opportunity) => opportunity.sceneId === state.sceneId,
  );
  if (currentIndex <= 0) return state;
  const inferred = definition.opportunities
    .slice(0, currentIndex)
    .map((opportunity) => opportunity.opportunityId);
  const completedOpportunityIds = [
    ...new Set([...state.campaign.completedOpportunityIds, ...inferred]),
  ];
  if (completedOpportunityIds.length === state.campaign.completedOpportunityIds.length) {
    return state;
  }
  return parseWorldState({
    ...state,
    campaign: { ...state.campaign, completedOpportunityIds },
  });
}
