import type {
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  CharacterId,
  WorldState,
} from '@longzhong/contracts';

function responseSummary(response: AiWorldEvolutionResponse): string {
  return response.beats
    .map((beat) => beat.text)
    .join(' ')
    .slice(0, 500);
}

export function campaignOpenInteractionObligation(state: WorldState, characterId: CharacterId) {
  const interaction = state.activeInteraction;
  if (interaction === null) return null;
  return (
    state.interactionObligations.find(
      (obligation) =>
        obligation.status === 'open' &&
        obligation.sourceEventId === interaction.triggerEventId &&
        obligation.targetCharacterIds.includes(characterId),
    ) ?? null
  );
}

function obligationResolutions(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
) {
  const primary =
    request.interaction?.obligationId == null || response.interactionObligationResolution == null
      ? []
      : [
          {
            obligationId: request.interaction.obligationId,
            actorId: request.actor.characterId,
            resolution: response.interactionObligationResolution,
          },
        ];
  const supporting = (response.supportingActorUpdates ?? []).flatMap((update) => {
    const context = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === update.actorId,
    );
    return context?.interaction?.obligationId == null ||
      update.interactionObligationResolution == null
      ? []
      : [
          {
            obligationId: context.interaction.obligationId,
            actorId: update.actorId,
            resolution: update.interactionObligationResolution,
          },
        ];
  });
  return [...primary, ...supporting];
}

export function campaignInteractionObligationsAfterProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  eventId: WorldState['eventLog'][number]['eventId'],
) {
  const newObligationKind = response.interactionObligationKind;
  const resolutions = obligationResolutions(request, response);
  let obligations = state.interactionObligations.map((obligation) => {
    const matching = resolutions.filter(
      (resolution) =>
        obligation.status === 'open' &&
        resolution.obligationId === obligation.obligationId &&
        obligation.targetCharacterIds.includes(resolution.actorId),
    );
    if (matching.length === 0) return obligation;
    const resolvedTargetCharacterIds = [
      ...new Set([
        ...obligation.resolvedTargetCharacterIds,
        ...matching.map((resolution) => resolution.actorId),
      ]),
    ];
    return {
      ...obligation,
      resolvedTargetCharacterIds,
      resolutionEventIds: [...obligation.resolutionEventIds, ...matching.map(() => eventId)],
      resolutionKinds: [
        ...obligation.resolutionKinds,
        ...matching.map((resolution) => resolution.resolution),
      ],
      status: obligation.targetCharacterIds.every((characterId) =>
        resolvedTargetCharacterIds.includes(characterId),
      )
        ? ('resolved' as const)
        : obligation.status,
    };
  });
  if (
    newObligationKind !== null &&
    newObligationKind !== undefined &&
    response.responseRequiredFromCharacterIds.length > 0
  ) {
    obligations = [
      ...obligations,
      {
        obligationId: `obligation.world.${state.revision + 1}`,
        sourceEventId: eventId,
        kind: newObligationKind,
        targetCharacterIds: response.responseRequiredFromCharacterIds,
        resolvedTargetCharacterIds: [],
        resolutionEventIds: [],
        resolutionKinds: [],
        status: 'open' as const,
        summary: responseSummary(response),
      },
    ];
  }
  return obligations;
}
