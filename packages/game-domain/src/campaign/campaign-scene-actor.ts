import { SIX_ACT_CAMPAIGN_DEFINITIONS } from '@longzhong/chapter-content';
import type { CharacterId, WorldState } from '@longzhong/contracts';

import { currentCampaignHook, nextCampaignMilestone } from './campaign-ai-context';

export function nextCampaignOpenSceneActor(state: WorldState): CharacterId | null {
  if (
    state.paused ||
    state.activeInteraction !== null ||
    state.campaign.actSummaries.some((item) => item.actId === state.actId)
  ) {
    return null;
  }
  const hook = currentCampaignHook(state);
  const encounterResponder = hook?.encounter?.requiredResponderCharacterIds
    .map((characterId) =>
      state.characterStates.find(
        (character) =>
          character.characterId === characterId &&
          character.present &&
          character.locationId === state.playerState.locationId,
      ),
    )
    .find((character) => character !== undefined);
  if (encounterResponder !== undefined) return encounterResponder.characterId;
  const hookOwner = state.characterStates.find(
    (character) =>
      character.characterId === hook?.ownerCharacterId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (hookOwner !== undefined) return hookOwner.characterId;
  const milestoneOwner = state.characterStates.find(
    (character) =>
      character.characterId === nextCampaignMilestone(state)?.ownerCharacterId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (milestoneOwner !== undefined) return milestoneOwner.characterId;
  const actOwnerId = SIX_ACT_CAMPAIGN_DEFINITIONS.find(
    (definition) => definition.actId === state.actId,
  )?.publicEvaluationOwnerId;
  const actor = state.characterStates.find(
    (character) =>
      character.characterId === actOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (actor !== undefined) return actor.characterId;
  return (
    state.characterStates.find(
      (character) => character.present && character.locationId === state.playerState.locationId,
    )?.characterId ?? null
  );
}
