import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type HistoryAttractorDefinition,
} from '@longzhong/chapter-content';
import {
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { campaignDialogueAudience, currentCampaignHook } from './campaign-ai-context';

export function validateCampaignAudience(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
) {
  const establishedIds = new Set(response.establishedCharacterIds ?? []);
  const addressed = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? beat.addressedCharacterIds : [],
  );
  for (const characterId of addressed) {
    if (characterId === 'player') continue;
    const character = state.characterStates.find((item) => item.characterId === characterId);
    if (
      character === undefined ||
      (!character.present && !establishedIds.has(characterId)) ||
      (!establishedIds.has(characterId) && character.locationId !== actor.locationId)
    ) {
      throw new TypeError('World proposal addresses an unavailable character');
    }
  }
  const depicted = response.beats.flatMap((beat) =>
    beat.kind === 'stage_direction' ? (beat.depictedCharacterIds ?? []) : [],
  );
  for (const characterId of depicted) {
    if (characterId === 'player') continue;
    const character = state.characterStates.find((item) => item.characterId === characterId);
    if (
      character === undefined ||
      (!character.present && !establishedIds.has(characterId)) ||
      (!establishedIds.has(characterId) && character.locationId !== actor.locationId)
    ) {
      throw new TypeError(`World proposal depicts unavailable character ID: ${characterId}`);
    }
  }
}

function moveCampaignParticipants(state: WorldState, destinationLocationId: string | null) {
  if (destinationLocationId === null) {
    return {
      sceneId: state.sceneId,
      playerState: state.playerState,
      characterStates: state.characterStates,
    };
  }
  const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId)!;
  const participantIds = new Set(definition.participantCharacterIds);
  const destinationHook = definition.hooks.find(
    (hook) =>
      hook.locationId === destinationLocationId &&
      currentCampaignHook(state)?.hookId === hook.hookId,
  );
  return {
    sceneId: stableId.scene(destinationHook?.sceneId ?? state.sceneId),
    playerState: { ...state.playerState, locationId: destinationLocationId },
    characterStates: state.characterStates.map((character) =>
      character.present && participantIds.has(character.characterId)
        ? { ...character, locationId: destinationLocationId }
        : character,
    ),
  };
}

export function prepareCampaignProposalState(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
) {
  const moved = moveCampaignParticipants(state, response.destinationLocationId);
  const establishedIds = new Set(response.establishedCharacterIds ?? []);
  const locationId = response.destinationLocationId ?? state.playerState.locationId;
  const characterStates = moved.characterStates.map((character) =>
    establishedIds.has(character.characterId)
      ? {
          ...character,
          present: true,
          locationId,
          nextDecisionAtMs: state.simulationTimeMs,
        }
      : character,
  );
  return {
    ...moved,
    characterStates,
    actor: characterStates.find((character) => character.characterId === actor.characterId)!,
  };
}

export function buildCampaignProposalEvent(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  actor: WorldCharacterState,
  milestone: HistoryAttractorDefinition | null,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
  occurredAtMs: number,
) {
  const hasDialogue = response.beats.some((beat) => beat.kind === 'dialogue');
  const startsInteraction =
    state.activeInteraction === null && response.responseRequiredFromCharacterIds.length > 0;
  return {
    eventId,
    revision,
    occurredAtMs,
    kind:
      milestone !== null
        ? ('history_anchor' as const)
        : !hasDialogue
          ? ('npc_action' as const)
          : ('npc_utterance' as const),
    visibility: 'character_experience' as const,
    actorId: actor.characterId,
    audienceCharacterIds: campaignDialogueAudience(response.beats),
    actionTag: response.actionTag,
    beats: response.beats,
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId: response.destinationLocationId,
    establishedCharacterIds: response.establishedCharacterIds ?? [],
    interactionId:
      state.activeInteraction?.interactionId ??
      (startsInteraction ? `interaction.world.${revision}` : null),
    rootEventId: state.activeInteraction?.triggerEventId ?? null,
    turnRole:
      milestone !== null
        ? ('scene_action' as const)
        : request.turnMode === 'observer_reaction'
          ? ('observer_reaction' as const)
          : request.turnMode === 'player_reply'
            ? ('primary_response' as const)
            : ('autonomous' as const),
  };
}
