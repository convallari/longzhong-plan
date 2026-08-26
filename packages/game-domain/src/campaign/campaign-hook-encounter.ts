import type { CampaignSceneHookDefinition } from '@longzhong/chapter-content';
import type {
  AiWorldPresentCharacter,
  AiWorldTurnMode,
  WorldCharacterState,
  WorldState,
} from '@longzhong/contracts';

import { buildAiWorldPresentCharacters } from '../world/world-request-context';
import type { CampaignHookActionStage } from './campaign-ai-actions';

export function campaignHookActionStage(
  state: WorldState,
  actor: WorldCharacterState,
  mode: AiWorldTurnMode,
  hook: CampaignSceneHookDefinition | null,
): CampaignHookActionStage {
  if (hook === null) return null;
  if (
    mode === 'story_advance' &&
    state.activeInteraction === null &&
    actor.characterId === hook.ownerCharacterId &&
    actor.locationId !== hook.locationId
  ) {
    const location = state.locations.find((candidate) => candidate.locationId === hook.locationId);
    if (location === undefined) {
      throw new TypeError(`Campaign hook location is missing: ${hook.locationId}`);
    }
    return { kind: 'enter', locationLabel: location.label };
  }
  const encounter = hook.encounter;
  if (encounter === undefined) return null;
  const encounterCharacters = encounter.characterIds.map((characterId) => {
    const character = state.characterStates.find(
      (candidate) => candidate.characterId === characterId,
    );
    if (character === undefined) {
      throw new TypeError(`Campaign hook encounter character is missing: ${characterId}`);
    }
    return character;
  });
  const establishedHere = encounterCharacters.every(
    (character) => character.present && character.locationId === hook.locationId,
  );
  if (!establishedHere && encounterCharacters.some((character) => character.present)) {
    throw new TypeError(
      `Campaign hook encounter character is already present elsewhere: ${hook.hookId}`,
    );
  }
  if (
    !establishedHere &&
    state.activeInteraction === null &&
    actor.characterId === hook.ownerCharacterId &&
    actor.locationId === hook.locationId
  ) {
    return { kind: 'start_encounter' };
  }
  return null;
}

export function campaignHookEncounterCharacters(
  state: WorldState,
  hook: CampaignSceneHookDefinition | null,
  hookStage: CampaignHookActionStage,
): readonly WorldCharacterState[] {
  if (hook?.encounter === undefined || hookStage?.kind !== 'start_encounter') return [];
  return hook.encounter.characterIds.map((characterId) => {
    const character = state.characterStates.find(
      (candidate) => candidate.characterId === characterId,
    );
    if (character === undefined) {
      throw new TypeError(`Campaign hook encounter character is missing: ${characterId}`);
    }
    return character;
  });
}

export function campaignEncounterableCharacters(
  state: WorldState,
  actor: WorldCharacterState,
  hook: CampaignSceneHookDefinition | null,
  hookStage: CampaignHookActionStage,
): readonly AiWorldPresentCharacter[] {
  const encounterCharacters = campaignHookEncounterCharacters(state, hook, hookStage);
  if (encounterCharacters.length === 0) return [];
  const encounterIds = new Set(encounterCharacters.map((character) => character.characterId));
  const withEncounterCandidates = {
    ...state,
    characterStates: state.characterStates.map((character) =>
      encounterIds.has(character.characterId)
        ? { ...character, present: true, locationId: actor.locationId }
        : character,
    ),
  };
  return buildAiWorldPresentCharacters(withEncounterCandidates, actor).filter((character) =>
    encounterIds.has(character.characterId),
  );
}
