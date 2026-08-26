import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  WorldState,
} from '@longzhong/contracts';

import {
  CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
  CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
  CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
} from './campaign-ai-actions';
import { currentCampaignHook, nextCampaignMilestone } from './campaign-ai-context';

export function campaignMilestoneForResponse(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
) {
  const next = nextCampaignMilestone(state);
  if (
    next === null ||
    response.resolution.kind !== 'world_action_result' ||
    response.resolution.status !== 'success'
  ) {
    return null;
  }
  if (response.actionTag === CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG) {
    return request.mayAdvanceAttractor && request.currentAttractor?.attractorId === next.attractorId
      ? next
      : null;
  }
  const hook = currentCampaignHook(state);
  return [CAMPAIGN_RESOLVE_HOOK_ACTION_TAG, CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG].includes(
    response.actionTag,
  ) && hook?.attractorId === next.attractorId
    ? next
    : null;
}

export function campaignAfterSuccessfulHook(
  state: WorldState,
  response: AiWorldEvolutionResponse,
): WorldState['campaign'] {
  if (
    ![CAMPAIGN_RESOLVE_HOOK_ACTION_TAG, CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG].includes(
      response.actionTag,
    ) ||
    response.resolution.kind !== 'world_action_result' ||
    response.resolution.status !== 'success'
  ) {
    return state.campaign;
  }
  const hookId = currentCampaignHook(state)?.hookId;
  if (hookId === undefined) return state.campaign;
  return {
    ...state.campaign,
    completedOpportunityIds: [...new Set([...state.campaign.completedOpportunityIds, hookId])],
  };
}
