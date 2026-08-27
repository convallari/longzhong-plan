import type { CampaignSceneHookDefinition } from '@longzhong/chapter-content';
import {
  AI_WORLD_MAX_SUPPORTING_ACTORS,
  stableId,
  type AiWorldInteractionContext,
  type CharacterId,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { buildContinuityCreationIds } from '../world/world-request-capabilities';
import {
  buildAiWorldActorContext,
  requiredAiWorldSceneSpeakerIds,
  selectAiWorldSupportingCharacters,
} from '../world/world-request-context';
import type { CampaignHookActionStage } from './campaign-ai-actions';
import { campaignHookEncounterCharacters } from './campaign-hook-encounter';

export function buildCampaignRequestParticipants(
  state: WorldState,
  actor: WorldCharacterState,
  presentingPlayerAction: boolean,
  hook: CampaignSceneHookDefinition | null,
  hookStage: CampaignHookActionStage,
  allowedEffectsFor: (characterId: CharacterId) => readonly string[],
  interactionFor: (characterId: CharacterId) => AiWorldInteractionContext | null,
) {
  const encounterCharacters = campaignHookEncounterCharacters(state, hook, hookStage);
  const encounterIds = new Set(encounterCharacters.map((character) => character.characterId));
  const characters = [
    ...encounterCharacters,
    ...selectAiWorldSupportingCharacters(state, actor).filter(
      (character) => !encounterIds.has(character.characterId),
    ),
  ];
  if (characters.length > AI_WORLD_MAX_SUPPORTING_ACTORS) {
    throw new RangeError(
      `Campaign scene has more than ${AI_WORLD_MAX_SUPPORTING_ACTORS} supporting characters`,
    );
  }
  const contexts = characters.map((supportingActor) => {
    const allowedEffects = presentingPlayerAction
      ? []
      : allowedEffectsFor(supportingActor.characterId);
    return {
      actor: buildAiWorldActorContext(state, supportingActor),
      interaction: interactionFor(supportingActor.characterId),
      allowedEffects,
      continuityCreationIds: buildContinuityCreationIds(
        supportingActor,
        state.revision + 1,
        allowedEffects,
      ),
    };
  });
  const supportingIds = characters.map((character) => character.characterId);
  const requiredSceneSpeakerIds =
    hook?.encounter !== undefined && hookStage?.kind === 'start_encounter'
      ? [actor.characterId, ...hook.encounter.requiredResponderCharacterIds.map(stableId.character)]
      : requiredAiWorldSceneSpeakerIds(state, actor.characterId, supportingIds);
  return { characters, contexts, requiredSceneSpeakerIds };
}
