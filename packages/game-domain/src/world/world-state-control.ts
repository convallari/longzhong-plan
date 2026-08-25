import {
  parseWorldState,
  stableId,
  type WorldPauseReason,
  type WorldPlayerInputKind,
  type WorldState,
} from '@longzhong/contracts';

export function pauseWorld(state: WorldState, reason: WorldPauseReason): WorldState {
  if (state.paused && state.pauseReason === reason) return state;
  return parseWorldState({ ...state, paused: true, pauseReason: reason });
}

export function resumeWorld(state: WorldState): WorldState {
  if (!state.paused) return state;
  return parseWorldState({ ...state, paused: false, pauseReason: null });
}

export function advanceWorldClock(state: WorldState, elapsedMs: number): WorldState {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) {
    throw new RangeError('World clock elapsedMs must be a non-negative integer');
  }
  if (state.paused || elapsedMs === 0) return state;
  return parseWorldState({
    ...state,
    characterStates: state.characterStates.map((character) => ({
      ...character,
      nextDecisionAtMs: Math.max(0, character.nextDecisionAtMs - elapsedMs),
    })),
  });
}

export function recordPlayerWorldInput(
  state: WorldState,
  commandId: string,
  playerText: string,
  inputKind: WorldPlayerInputKind = 'player_utterance',
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.activeInteraction !== null) throw new Error('The previous scene beat is incomplete');
  if (state.processedCommandIds.includes(commandId)) return state;
  const text = playerText.trim();
  if (text.length === 0 || text.length > 1_000) {
    throw new RangeError('Player world input must contain 1-1000 characters');
  }
  if (inputKind !== 'player_utterance' && inputKind !== 'player_action') {
    throw new TypeError('Player world input kind is invalid');
  }
  const eventId = stableId.domainEvent(`event.world.${state.revision + 1}`);
  const revision = state.revision + 1;
  const interactionId = `interaction.world.${revision}`;
  const audienceCharacterIds = state.characterStates
    .filter(
      (character) => character.present && character.locationId === state.playerState.locationId,
    )
    .map((character) => character.characterId);
  return parseWorldState({
    ...state,
    revision,
    eventLog: [
      ...state.eventLog,
      {
        eventId,
        revision,
        occurredAtMs: state.simulationTimeMs,
        kind: inputKind,
        visibility: 'character_experience',
        actorId: 'player',
        audienceCharacterIds,
        actionTag: 'world-action.player.free-input',
        beats: [{ kind: 'player_input', phase: 'current_scene', text }],
        sceneContext: {
          actId: state.actId,
          sceneId: state.sceneId,
          locationId: state.playerState.locationId,
        },
        destinationLocationId: null,
        establishedCharacterIds: [],
        interactionId,
        rootEventId: eventId,
        turnRole: 'player_input',
      },
    ],
    characterStates: state.characterStates.map((character) =>
      audienceCharacterIds.includes(character.characterId)
        ? { ...character, memoryEventIds: [...character.memoryEventIds, eventId] }
        : character,
    ),
    processedCommandIds: [...state.processedCommandIds, commandId],
    activeInteraction: {
      interactionId,
      triggerEventId: eventId,
      stage: 'awaiting_arbitration',
      plannedTurns: [],
      completedActorIds: [],
      sceneActionCommitted: false,
      playerActionRequested: false,
      responseNeed: 'none',
      sceneContinuation: 'hold',
    },
  });
}
