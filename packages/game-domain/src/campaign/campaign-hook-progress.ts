import type {
  CampaignActDefinition,
  CampaignSceneHookDefinition,
} from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

function attractorSatisfied(state: WorldState, attractorId: string): boolean {
  return (
    state.attractors.find((attractor) => attractor.attractorId === attractorId)?.status ===
    'satisfied'
  );
}

export function campaignHookCompleted(
  state: WorldState,
  hook: CampaignSceneHookDefinition,
): boolean {
  return state.campaign.completedOpportunityIds.includes(hook.hookId);
}

export function campaignHookHasPlayerResolution(
  state: WorldState,
  hook: CampaignSceneHookDefinition,
): boolean {
  return state.campaign.actionEvidence.some(
    (evidence) => evidence.opportunityId === hook.hookId && evidence.dutyRelevance !== 'supporting',
  );
}

export function campaignHookActive(state: WorldState, hook: CampaignSceneHookDefinition): boolean {
  const activation = hook.activation;
  if (campaignHookCompleted(state, hook)) return false;
  if (hook.isRemediation && !state.campaign.actionEvidence.some((item) => item.remediationNeeded)) {
    return false;
  }
  if (activation?.factIds?.some((factId) => state.facts[factId] !== true)) return false;
  if (activation?.attractorIds?.some((attractorId) => !attractorSatisfied(state, attractorId))) {
    return false;
  }
  if (activation?.untilFactIds?.some((factId) => state.facts[factId] === true)) return false;
  if (
    activation?.untilAttractorIds?.some((attractorId) => attractorSatisfied(state, attractorId))
  ) {
    return false;
  }
  return true;
}

export function campaignHookForScene(
  definition: CampaignActDefinition,
  sceneId: string,
): CampaignSceneHookDefinition | null {
  return (
    definition.hooks
      .filter((hook) => hook.sceneId === sceneId)
      .sort((left, right) => left.hookId.localeCompare(right.hookId))[0] ?? null
  );
}

function selectionRank(
  state: WorldState,
  hook: CampaignSceneHookDefinition,
  currentAttractorId: string | null,
): readonly [number, string] {
  const pendingHookId = state.campaign.pendingPlayerResponse?.opportunityId ?? null;
  if (hook.hookId === pendingHookId) return [0, hook.hookId];
  if (hook.sceneId === state.sceneId) return [1, hook.hookId];
  if (hook.attractorId !== undefined && hook.attractorId === currentAttractorId) {
    return [2, hook.hookId];
  }
  if (hook.isRemediation) return [3, hook.hookId];
  if (hook.participation === 'player_owned') return [4, hook.hookId];
  return [5, hook.hookId];
}

export function selectCampaignHook(
  definition: CampaignActDefinition,
  state: WorldState,
  currentAttractorId: string | null,
): CampaignSceneHookDefinition | null {
  if (state.actId !== definition.actId) return null;
  return (
    definition.hooks
      .filter((hook) => campaignHookActive(state, hook))
      .sort((left, right) => {
        const leftRank = selectionRank(state, left, currentAttractorId);
        const rightRank = selectionRank(state, right, currentAttractorId);
        return leftRank[0] - rightRank[0] || leftRank[1].localeCompare(rightRank[1]);
      })[0] ?? null
  );
}

/** Save v8 keeps the legacy field names, but hook completion is never inferred from scene order. */
export function normalizeLegacyCampaignOpportunityProgress(state: WorldState): WorldState {
  return state;
}
