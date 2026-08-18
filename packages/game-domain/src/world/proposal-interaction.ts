import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  WorldState,
} from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

function completedInteractionActorIds(
  interaction: NonNullable<WorldState['activeInteraction']>,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
) {
  const sceneSpeakerIds = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? [beat.speakerId] : [],
  );
  const optionalInterjectorIds =
    request.interaction?.role === 'primary'
      ? interaction.plannedTurns
          .filter((turn) => turn.role === 'interjector')
          .map((turn) => turn.actorId)
      : [];
  return [
    ...new Set([
      ...interaction.completedActorIds,
      request.actor.characterId,
      ...optionalInterjectorIds,
      ...sceneSpeakerIds.filter((speakerId) =>
        interaction.plannedTurns.some((turn) => turn.actorId === speakerId),
      ),
    ]),
  ];
}

export function interactionAfterProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldState['activeInteraction'] {
  const interaction = state.activeInteraction;
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const primaryActionCompletedBeat =
    request.interaction?.role === 'primary' &&
    (action.kind === 'move' || response.destinationLocationId !== null);
  const followupActorIds = response.responseRequiredFromCharacterIds;
  if (primaryActionCompletedBeat) {
    return null;
  }

  if (interaction === null) {
    if (followupActorIds.length === 0) return null;
    const revision = state.revision + 1;
    return {
      interactionId: `interaction.world.${revision}`,
      triggerEventId: stableId.domainEvent(`event.world.${revision}`),
      stage: 'awaiting_reactions',
      plannedTurns: followupActorIds.map((actorId) => ({
        actorId,
        role: 'followup' as const,
        reason: 'addressed' as const,
      })),
      completedActorIds: [],
      sceneActionCommitted: true,
      playerActionRequested: false,
      speechAct: null,
      playerNeedsOrientation: false,
      focusEventId: stableId.domainEvent(`event.world.${revision}`),
      contributionPotential: null,
      responseNeed: 'none',
      sceneContinuation: 'may',
    };
  }

  if (request.interaction === null) {
    if (followupActorIds.length === 0) return null;
    return {
      ...interaction,
      plannedTurns: [
        ...interaction.plannedTurns,
        ...followupActorIds.map((actorId) => ({
          actorId,
          role: 'followup' as const,
          reason: 'addressed' as const,
        })),
      ],
      stage: 'awaiting_reactions',
      sceneActionCommitted: true,
    };
  }

  const completedActorIds = completedInteractionActorIds(interaction, request, response);
  const plannedTurns = [
    ...interaction.plannedTurns,
    ...followupActorIds.map((actorId) => ({
      actorId,
      role: 'followup' as const,
      reason: 'addressed' as const,
    })),
  ];
  const finished = plannedTurns.every((turn) => completedActorIds.includes(turn.actorId));
  if (finished && (interaction.sceneActionCommitted || request.interaction.role === 'primary')) {
    return null;
  }
  return {
    ...interaction,
    plannedTurns,
    completedActorIds,
    stage: finished ? 'awaiting_scene_action' : 'awaiting_reactions',
  };
}
