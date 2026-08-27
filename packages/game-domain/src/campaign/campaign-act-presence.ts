import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
  type CampaignActDefinition,
} from '@longzhong/chapter-content';
import {
  parseWorldState,
  type CharacterId,
  type WorldEvent,
  type WorldState,
} from '@longzhong/contracts';

const OFFSTAGE_DECISION_DELAY_MS = 86_400_000;

export function campaignActEntryPresentIds(definition: CampaignActDefinition): ReadonlySet<string> {
  const entryIds = new Set(definition.entryPresentCharacterIds);
  if (entryIds.size !== definition.entryPresentCharacterIds.length) {
    throw new TypeError(`Campaign act repeats an entry character: ${definition.actId}`);
  }
  if (
    definition.entryPresentCharacterIds.some(
      (id) => !definition.participantCharacterIds.includes(id),
    )
  ) {
    throw new TypeError(`Campaign act entry character is outside its roster: ${definition.actId}`);
  }
  return entryIds;
}

function eventIncludesCharacter(event: WorldEvent, characterId: CharacterId): boolean {
  return (
    event.actorId === characterId ||
    event.audienceCharacterIds.includes(characterId) ||
    event.establishedCharacterIds.includes(characterId) ||
    event.beats.some(
      (beat) =>
        (beat.kind === 'dialogue' &&
          (beat.speakerId === characterId || beat.addressedCharacterIds.includes(characterId))) ||
        (beat.kind === 'stage_direction' &&
          beat.depictedCharacterIds?.includes(characterId) === true),
    )
  );
}

function characterHasEnteredCurrentAct(state: WorldState, characterId: CharacterId): boolean {
  if (
    state.eventLog.some(
      (event) =>
        event.sceneContext?.actId === state.actId && eventIncludesCharacter(event, characterId),
    )
  ) {
    return true;
  }
  if (state.activeInteraction?.plannedTurns.some((turn) => turn.actorId === characterId) === true) {
    return true;
  }
  return SIX_ACT_HISTORY_ATTRACTORS.some(
    (definition) =>
      definition.actId === state.actId &&
      definition.ownerCharacterId === characterId &&
      state.attractors.find((attractor) => attractor.attractorId === definition.attractorId)
        ?.status === 'satisfied',
  );
}

/**
 * Repairs saves created while the act roster was incorrectly treated as the entry scene cast.
 * A character who has actually appeared, been addressed, entered an interaction, or completed an
 * owned milestone is retained; only unobserved premature presence is removed.
 */
export function normalizeCampaignActPresence(state: WorldState): WorldState {
  const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId);
  if (definition === undefined) return state;
  const entryIds = campaignActEntryPresentIds(definition);
  const deferredIds = new Set(
    definition.participantCharacterIds.filter((characterId) => !entryIds.has(characterId)),
  );
  let changed = false;
  const characterStates = state.characterStates.map((character) => {
    if (
      !character.present ||
      !deferredIds.has(character.characterId) ||
      characterHasEnteredCurrentAct(state, character.characterId)
    ) {
      return character;
    }
    changed = true;
    return {
      ...character,
      present: false,
      nextDecisionAtMs: Math.max(
        character.nextDecisionAtMs,
        state.simulationTimeMs + OFFSTAGE_DECISION_DELAY_MS,
      ),
    };
  });
  return changed ? parseWorldState({ ...state, characterStates }) : state;
}
