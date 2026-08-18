import type { CampaignSceneOpportunityDefinition } from '@longzhong/chapter-content';
import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  WorldState,
} from '@longzhong/contracts';

import {
  CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
  CAMPAIGN_INVESTIGATE_CURRENT_SCENE_ACTION_TAG,
} from './campaign-ai-actions';
import { campaignTransitionStatus, currentCampaignOpportunity } from './campaign-ai-context';
import { campaignOpportunityHasPlayerResolution } from './campaign-opportunity-progress';

const FREE_SCENE_TRUST_EVIDENCE = new Set(['considered_expression', 'overreach', 'deception']);
const OPEN_CONTINUITY_STATUSES = new Set(['active', 'suspended', 'open']);

function isPlayerOwnedCompletion(
  actionTag: string,
  opportunity: CampaignSceneOpportunityDefinition | null,
): boolean {
  return (
    actionTag === CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG &&
    opportunity?.participation === 'player_owned'
  );
}

function playerOwnedCompletionAuthorized(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  opportunity: CampaignSceneOpportunityDefinition | null,
): boolean {
  const validTurn =
    (request.turnMode === 'player_reply' && state.activeInteraction !== null) ||
    (request.turnMode === 'story_advance' && state.activeInteraction === null);
  return (
    validTurn && opportunity !== null && campaignOpportunityHasPlayerResolution(state, opportunity)
  );
}

function investigationHasNoResult(actionTag: string, response: AiWorldEvolutionResponse): boolean {
  return (
    actionTag === CAMPAIGN_INVESTIGATE_CURRENT_SCENE_ACTION_TAG &&
    !response.beats.some((beat) => beat.phase === 'action_result')
  );
}

function validateSupportingActorAuthorities(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  for (const update of response.supportingActorUpdates ?? []) {
    const supporting = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === update.actorId,
    );
    if (supporting === undefined) {
      throw new TypeError('Campaign scene updates an unavailable supporting actor');
    }
    validateCampaignAuthority(
      state,
      {
        ...request,
        actor: supporting.actor,
        supportingActors: [],
        requiredSceneSpeakerIds: [],
        interaction: supporting.interaction,
        allowedEffects: supporting.allowedEffects,
        continuityCreationIds: supporting.continuityCreationIds,
      },
      { ...response, ...update, supportingActorUpdates: [] },
    );
  }
}

export function validateCampaignAuthority(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const opportunity = currentCampaignOpportunity(state);
  const issues: string[] = [];
  if (
    action.actionTag === CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG &&
    response.progressionAttractorId !== (opportunity?.completionAttractorId ?? null)
  ) {
    issues.push('current opportunity must complete only its mapped historical attractor');
  }
  if (
    action.actionTag === CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG &&
    opportunity !== null &&
    state.campaign.completedOpportunityIds.includes(opportunity.opportunityId)
  ) {
    issues.push('current opportunity is already completed');
  }
  if (
    isPlayerOwnedCompletion(action.actionTag, opportunity) &&
    !playerOwnedCompletionAuthorized(state, request, opportunity)
  ) {
    issues.push('player-owned opportunity requires accepted player resolution evidence');
  }
  if (response.knowledgeUpdates.length > 0) issues.push('cannot create character knowledge');
  if (investigationHasNoResult(action.actionTag, response)) {
    issues.push('investigation requires an action-result beat');
  }
  const playerOwnedCompletion = isPlayerOwnedCompletion(action.actionTag, opportunity);
  if (action.completion === 'open' || playerOwnedCompletion) {
    if (response.evidence.some((item) => !FREE_SCENE_TRUST_EVIDENCE.has(item.kind))) {
      issues.push('open reactions cannot settle completion-based trust evidence');
    }
    const transitions = [
      ...response.intentionUpdates,
      ...response.commitmentUpdates,
      ...response.matterUpdates,
    ]
      .map(campaignTransitionStatus)
      .filter((status): status is string => status !== null);
    if (transitions.some((status) => !OPEN_CONTINUITY_STATUSES.has(status))) {
      issues.push('open reactions cannot resolve continuity obligations');
    }
  } else if (
    response.evidence.length > 0 ||
    response.beliefUpdates.length > 0 ||
    response.intentionUpdates.length > 0 ||
    response.commitmentUpdates.length > 0 ||
    response.matterUpdates.length > 0 ||
    response.relationshipAttitudeUpdate !== null
  ) {
    issues.push('history milestones cannot carry unrelated character-state effects');
  }
  if (issues.length > 0) {
    throw new TypeError(`Campaign scene authority violation: ${issues.join('; ')}`);
  }
  validateSupportingActorAuthorities(state, request, response);
}
