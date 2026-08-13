import type { WorldState } from '@longzhong/contracts';

import { ACT3_ADVANCE_STORY_ACTION, act3StoryProgressionDestination } from './act3-progression';
import { act3EncounterFactId } from './act3-presence';
import { createAct3WorldInitialState } from './act3-state';
import { applyAct3HardAction, moveAct3WorldGroup, progressAct3AttractorAtTime } from './proposal';

/**
 * Replays only deterministic scene/presence effects for historical presentation. Dialogue and
 * continuity remain the accepted event log; this does not regenerate or reinterpret AI content.
 */
export function replayAct3PresentationTimeline(state: WorldState): readonly WorldState[] {
  let replay = createAct3WorldInitialState(state.contentVersion);
  return state.eventLog.map((event) => {
    const actor =
      event.actorId === 'player' || event.actorId === 'environment'
        ? undefined
        : replay.characterStates.find((character) => character.characterId === event.actorId);
    const destination =
      actor === undefined
        ? null
        : (event.destinationLocationId ??
          (event.actionTag === ACT3_ADVANCE_STORY_ACTION
            ? act3StoryProgressionDestination(replay, actor)
            : null));
    const moved =
      actor === undefined
        ? {
            playerState: replay.playerState,
            characters: replay.characterStates,
            facts: replay.facts,
            sceneId: replay.sceneId,
          }
        : moveAct3WorldGroup(replay, actor, destination);
    const encounterIds = new Set(event.establishedCharacterIds);
    const encounterFacts = { ...moved.facts };
    for (const characterId of encounterIds) {
      const factId = act3EncounterFactId(characterId);
      if (factId !== null) encounterFacts[factId] = true;
    }
    const encounterCharacters = moved.characters.map((character) =>
      encounterIds.has(character.characterId)
        ? {
            ...character,
            locationId: actor?.locationId ?? character.locationId,
            present: true,
          }
        : character,
    );
    const hard = applyAct3HardAction(
      { ...replay, facts: encounterFacts },
      event.actionTag,
      event.eventId,
    );
    replay = {
      ...replay,
      revision: event.revision,
      simulationTimeMs: event.occurredAtMs,
      sceneId: hard.sceneId === replay.sceneId ? moved.sceneId : hard.sceneId,
      playerState: moved.playerState,
      characterStates: encounterCharacters,
      facts: hard.facts,
      attractors: hard.attractors.map((item) =>
        progressAct3AttractorAtTime(item, event.occurredAtMs),
      ),
    };
    return replay;
  });
}
