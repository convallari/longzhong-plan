import type {
  AiWorldAllowedAction,
  WorldCharacterState,
  WorldInteractionTurnRole,
  WorldState,
} from '@longzhong/contracts';

export function buildWorldFollowupContext(
  state: WorldState,
  actor: WorldCharacterState,
  role: WorldInteractionTurnRole | undefined,
  allowedActions: readonly AiWorldAllowedAction[],
) {
  const interaction = state.activeInteraction;
  const alreadyScheduledCharacterIds = interaction?.plannedTurns.map((turn) => turn.actorId) ?? [];
  const remainingCapacity = Math.max(0, 2 - alreadyScheduledCharacterIds.length);
  const mustCompleteNow = allowedActions.every((action) => action.completion === 'required');
  const contentRequiredIds = allowedActions.flatMap(
    (action) => action.requiredFollowupCharacterIds ?? [],
  );
  const maxNewResponses =
    role === 'followup' || mustCompleteNow ? 0 : interaction === null ? 2 : remainingCapacity;
  return {
    eligibleCharacterIds: [
      ...state.characterStates
        .filter(
          (character) =>
            character.present &&
            character.locationId === actor.locationId &&
            character.characterId !== actor.characterId &&
            !alreadyScheduledCharacterIds.includes(character.characterId),
        )
        .map((character) => character.characterId),
      ...contentRequiredIds,
    ].filter((characterId, index, values) => values.indexOf(characterId) === index),
    alreadyScheduledCharacterIds,
    maxNewResponses: Math.max(maxNewResponses, contentRequiredIds.length),
  };
}

export function buildContinuityCreationIds(
  actor: WorldCharacterState,
  revision: number,
  allowedEffects: readonly string[],
) {
  return {
    knowledgeId: allowedEffects.includes('knowledge')
      ? `knowledge.${actor.characterId}.${revision}.1`
      : null,
    intentionId: allowedEffects.includes('intention')
      ? `intention.${actor.characterId}.${revision}.1`
      : null,
    commitmentId: allowedEffects.includes('commitment')
      ? `commitment.${actor.characterId}.${revision}.1`
      : null,
    matterId: allowedEffects.includes('matter')
      ? `matter.${actor.characterId}.${revision}.1`
      : null,
  };
}
