import type { CampaignSceneHookDefinition } from '@longzhong/chapter-content';
import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  WorldState,
} from '@longzhong/contracts';

import {
  CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
  CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG,
  CAMPAIGN_RESPOND_TO_PLAYER_ACTION_TAG,
  CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
  CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
} from './campaign-ai-actions';
import { campaignTransitionStatus, currentCampaignHook } from './campaign-ai-context';
import { campaignPlayerInactivityCount } from './campaign-autonomy';
import { campaignHookHasPlayerResolution } from './campaign-hook-progress';

const FREE_SCENE_TRUST_EVIDENCE = new Set(['considered_expression', 'overreach', 'deception']);
const OPEN_CONTINUITY_STATUSES = new Set(['active', 'suspended', 'open']);

function isPlayerOwnedCompletion(
  actionTag: string,
  hook: CampaignSceneHookDefinition | null,
): boolean {
  return actionTag === CAMPAIGN_RESOLVE_HOOK_ACTION_TAG && hook?.participation === 'player_owned';
}

function playerOwnedCompletionAuthorized(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  hook: CampaignSceneHookDefinition | null,
): boolean {
  const validTurn =
    (request.turnMode === 'player_reply' && state.activeInteraction !== null) ||
    (request.turnMode === 'story_advance' && state.activeInteraction === null);
  return (
    validTurn &&
    hook !== null &&
    (campaignHookHasPlayerResolution(state, hook) ||
      campaignPlayerInactivityCount(state, hook) >= 1)
  );
}

function validateSupportingActorAuthority(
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
  const hook = currentCampaignHook(state);
  const issues: string[] = [];
  if (
    action.actionTag === CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG &&
    (!request.mayAdvanceAttractor || request.currentAttractor === null)
  ) {
    issues.push('history progression requires current attractor authority');
  }
  if (
    action.actionTag === CAMPAIGN_RESOLVE_HOOK_ACTION_TAG &&
    hook !== null &&
    state.campaign.completedOpportunityIds.includes(hook.hookId)
  ) {
    issues.push('current hook is already resolved');
  }
  if (
    action.actionTag === CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG &&
    (hook === null || response.destinationLocationId !== hook.locationId)
  ) {
    issues.push('active hook movement must reach its declared location');
  }
  if (
    isPlayerOwnedCompletion(action.actionTag, hook) &&
    !playerOwnedCompletionAuthorized(state, request, hook)
  ) {
    issues.push('player-owned hook requires a completed player interaction or visible inactivity');
  }
  if (response.knowledgeUpdates.length > 0) issues.push('cannot create character knowledge');
  const hookResolution = [
    CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
    CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
  ].includes(action.actionTag);
  if (
    action.completion === 'open' ||
    hookResolution ||
    action.kind === 'player_action_result' ||
    action.actionTag === CAMPAIGN_RESPOND_TO_PLAYER_ACTION_TAG
  ) {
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
  validateSupportingActorAuthority(state, request, response);
}
