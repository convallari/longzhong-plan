import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
  type CampaignSceneOpportunityDefinition,
  type HistoryAttractorDefinition,
} from '@longzhong/chapter-content';
import type { AiWorldEvolutionResponse, CharacterId, WorldState } from '@longzhong/contracts';

export function campaignDialogueAudience(
  beats: AiWorldEvolutionResponse['beats'],
): readonly (CharacterId | 'player')[] {
  return [
    ...new Set(
      beats.flatMap((beat) => (beat.kind === 'dialogue' ? beat.addressedCharacterIds : [])),
    ),
  ];
}

export function campaignTransitionStatus(update: object): string | null {
  return 'targetId' in update && 'status' in update && typeof update.status === 'string'
    ? update.status
    : null;
}

function definitionFor(state: WorldState) {
  return SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId)!;
}

export function currentCampaignOpportunity(
  state: WorldState,
): CampaignSceneOpportunityDefinition | null {
  const definition = definitionFor(state);
  const exact = definition.opportunities.find((item) => item.sceneId === state.sceneId);
  if (definition.sceneHookId === undefined && exact !== undefined) return exact;
  return (
    [...definition.opportunities]
      .reverse()
      .find(
        (item) =>
          (item.scenePrerequisiteFactIds?.every((factId) => state.facts[factId] === true) ??
            true) &&
          (item.scenePrerequisiteAttractorIds?.every(
            (attractorId) =>
              state.attractors.find((attractor) => attractor.attractorId === attractorId)
                ?.status === 'satisfied',
          ) ??
            true),
      ) ??
    exact ??
    null
  );
}

function prerequisitesSatisfied(state: WorldState, definition: HistoryAttractorDefinition) {
  return definition.prerequisiteAttractorIds.every(
    (id) =>
      state.attractors.find((attractor) => attractor.attractorId === id)?.status === 'satisfied',
  );
}

export function nextCampaignMilestone(state: WorldState): HistoryAttractorDefinition | null {
  return (
    SIX_ACT_HISTORY_ATTRACTORS.find(
      (definition) =>
        definition.actId === state.actId &&
        state.attractors.find((item) => item.attractorId === definition.attractorId)?.status !==
          'satisfied' &&
        prerequisitesSatisfied(state, definition),
    ) ?? null
  );
}
