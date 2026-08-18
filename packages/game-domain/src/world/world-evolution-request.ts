import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionRequest,
  stableId,
  type AiWorldAllowedAction,
  type AiWorldEvolutionRequest,
  type AiWorldResponseExpectation,
  type AiWorldTurnMode,
  type CharacterId,
  type WorldCharacterState,
  type WorldInteractionTurnRole,
  type WorldState,
} from '@longzhong/contracts';

import { act3OpenSceneAction } from './act3-open-scenes';
import { act3NearbyLocalCharacterIds } from './act3-presence';
import { act3StoryProgressionAction, genericAct3Actions } from './act3-progression';
import { act3WorldRequestConstraints } from './act3-request-constraints';
import { act3HardActions } from './simulation';
import {
  buildContinuityCreationIds,
  buildWorldFollowupContext,
} from './world-request-capabilities';
import {
  buildAiWorldActorContext,
  buildAiWorldPresentCharacters,
  requiredAiWorldSceneSpeakerIds,
  relevantWorldEvents,
  selectAiWorldSupportingCharacters,
} from './world-request-context';

function orientationSceneAction(): AiWorldAllowedAction {
  return {
    actionTag: 'world-action.act3.orient-through-current-scene',
    kind: 'observe',
    presentation: 'stage_direction',
    completion: 'open',
    description:
      '让紧接发生的一项可观察变化澄清玩家当前疑点；变化必须提供理解所需的新线索，不得只推进无关目标',
    allowedLocationIds: [],
  };
}

function requestActions(
  state: WorldState,
  actor: WorldCharacterState,
  playerInput: string | undefined,
  hasPreviousActorEvent: boolean,
  turnMode: AiWorldTurnMode,
  focusedResponse: boolean,
  orientationMayContinue: boolean,
) {
  if (turnMode === 'npc_reply') {
    const requiredActions = act3HardActions(state, actor.characterId);
    if (requiredActions.length > 0) return requiredActions;
    return [
      {
        actionTag: 'world-action.act3.respond-to-character',
        kind: 'speak' as const,
        presentation: 'dialogue' as const,
        completion: 'open' as const,
        description: '直接回应replyToEvent中的在场人物，不把对方的话归给玩家',
        allowedLocationIds: [],
      },
      ...genericAct3Actions(actor, false).filter(
        (action) => action.kind === 'observe' || action.kind === 'wait',
      ),
    ];
  }
  if (turnMode === 'observer_reaction') {
    return genericAct3Actions(actor, true).filter(
      (action) => action.kind === 'speak' || action.kind === 'observe' || action.kind === 'wait',
    );
  }
  if (turnMode === 'player_reply') {
    const actions = genericAct3Actions(actor, true);
    if (focusedResponse) {
      const response = actions.filter(
        (action) => action.actionTag === 'world-action.act3.respond-to-player',
      );
      return orientationMayContinue ? [...response, orientationSceneAction()] : response;
    }
    return state.activeInteraction?.playerActionRequested === true
      ? actions
      : actions.filter((action) => action.kind !== 'move');
  }
  const openSceneAction = playerInput === undefined ? act3OpenSceneAction(state, actor) : null;
  if (openSceneAction !== null) return [openSceneAction];
  const requiredActions = act3HardActions(state, actor.characterId);
  if (playerInput === undefined && requiredActions.length > 0) return requiredActions;
  const progressionAction = act3StoryProgressionAction(
    state,
    actor,
    playerInput !== undefined,
    hasPreviousActorEvent,
  );
  if (progressionAction !== null) return [progressionAction];
  return [...genericAct3Actions(actor, playerInput !== undefined), ...requiredActions];
}

function requestTurnMode(
  role: WorldInteractionTurnRole | undefined,
  playerInput: string | undefined,
): AiWorldTurnMode {
  if (role === 'interjector') return 'observer_reaction';
  if (role === 'followup') return 'npc_reply';
  if (role === 'primary' || playerInput !== undefined) return 'player_reply';
  return 'story_advance';
}

function playerResponseFocus(
  interaction: WorldState['activeInteraction'],
  turnMode: AiWorldTurnMode,
) {
  const focusedResponse =
    turnMode === 'player_reply' &&
    interaction !== null &&
    (interaction.speechAct === 'question' || interaction.playerNeedsOrientation);
  return {
    focusedResponse,
    orientationMayContinue:
      focusedResponse &&
      interaction?.playerNeedsOrientation === true &&
      interaction.sceneContinuation !== 'hold',
  };
}

function requestReplyEvent(
  state: WorldState,
  characterId: CharacterId,
  role: WorldInteractionTurnRole | undefined,
) {
  const interaction = state.activeInteraction;
  if (interaction === null || role === undefined) return undefined;
  if (role === 'scene_lead') return undefined;
  if (role === 'followup') {
    const sourceEventId = state.interactionObligations.find(
      (obligation) =>
        obligation.status === 'open' &&
        obligation.targetCharacterIds.includes(characterId) &&
        state.eventLog.some(
          (event) =>
            event.eventId === obligation.sourceEventId &&
            event.interactionId === interaction.interactionId,
        ),
    )?.sourceEventId;
    if (sourceEventId !== undefined) {
      return state.eventLog.find((event) => event.eventId === sourceEventId);
    }
  }
  if (role !== 'followup') {
    return state.eventLog.find((event) => event.eventId === interaction.focusEventId);
  }
  return [...state.eventLog]
    .reverse()
    .find(
      (event) =>
        event.interactionId === interaction.interactionId &&
        event.audienceCharacterIds.includes(characterId),
    );
}

function requestEffects(
  turnMode: AiWorldTurnMode,
  allowedActions: readonly AiWorldAllowedAction[],
) {
  if (turnMode === 'story_advance') {
    return allowedActions.some(
      (action) => action.actionTag === 'world-action.act3.zhuge-jun-receive-letter',
    )
      ? ['commitment']
      : [];
  }
  if (turnMode === 'observer_reaction') {
    return ['trust_evidence', 'belief', 'intention', 'attitude'];
  }
  if (turnMode === 'npc_reply') {
    return ['belief', 'knowledge', 'intention', 'commitment', 'matter', 'attitude'];
  }
  return ['trust_evidence', 'belief', 'knowledge', 'intention', 'commitment', 'matter', 'attitude'];
}

function encounterableCharacters(state: WorldState, actor: WorldCharacterState) {
  const nearbyIds = act3NearbyLocalCharacterIds(state, actor.locationId);
  const withNearby = {
    ...state,
    characterStates: state.characterStates.map((character) => ({
      ...character,
      present: character.present || nearbyIds.has(character.characterId),
    })),
  };
  return buildAiWorldPresentCharacters(withNearby, actor).filter(
    (character) =>
      !state.characterStates.find(
        (candidate) => candidate.characterId === character.characterId && candidate.present,
      ),
  );
}

function act3ResponseExpectation(
  role: WorldInteractionTurnRole | undefined,
  responseNeed: AiWorldResponseExpectation | undefined,
): AiWorldResponseExpectation {
  if (role === 'interjector') return 'optional';
  if (role === 'primary') return responseNeed ?? 'required';
  if (role === 'followup') return 'required';
  return 'none';
}

function visibleReplyEvent(event: WorldState['eventLog'][number] | undefined) {
  return event === undefined
    ? null
    : { eventId: event.eventId, actorId: event.actorId, beats: event.beats };
}

function act3InteractionContext(
  state: WorldState,
  characterId: CharacterId,
  turn: NonNullable<WorldState['activeInteraction']>['plannedTurns'][number] | undefined,
) {
  const interaction = state.activeInteraction;
  if (interaction === null || turn === undefined) return null;
  const replyEvent = requestReplyEvent(state, characterId, turn.role);
  const obligation = state.interactionObligations.find(
    (item) =>
      item.status === 'open' &&
      item.sourceEventId === replyEvent?.eventId &&
      item.targetCharacterIds.includes(characterId),
  );
  return {
    interactionId: interaction.interactionId,
    rootEventId: interaction.triggerEventId,
    role: turn.role,
    reason: turn.reason,
    obligationId: obligation?.obligationId ?? null,
    obligationKind: obligation?.kind ?? null,
    speechAct: interaction.speechAct,
    playerNeedsOrientation: interaction.playerNeedsOrientation,
    focusEventId: interaction.focusEventId,
  };
}

function act3SupportingActors(state: WorldState, actor: WorldCharacterState) {
  const characters = selectAiWorldSupportingCharacters(state, actor);
  return {
    characters,
    contexts: characters.map((supportingActor) => {
      const turn = state.activeInteraction?.plannedTurns.find(
        (candidate) => candidate.actorId === supportingActor.characterId,
      );
      const allowedEffects = requestEffects(requestTurnMode(turn?.role, undefined), []);
      return {
        actor: buildAiWorldActorContext(state, supportingActor),
        interaction: act3InteractionContext(state, supportingActor.characterId, turn),
        allowedEffects,
        continuityCreationIds: buildContinuityCreationIds(
          supportingActor,
          state.revision + 1,
          allowedEffects,
        ),
      };
    }),
  };
}

export function buildAct3WorldEvolutionRequest(
  state: WorldState,
  requestId: string,
  actorId: CharacterId | string,
  playerInput?: string,
): AiWorldEvolutionRequest {
  const characterId = stableId.character(actorId);
  const actor = state.characterStates.find((item) => item.characterId === characterId);
  if (actor === undefined || !actor.present) throw new Error('World actor is not present');
  const interaction = state.activeInteraction;
  const interactionTurn = interaction?.plannedTurns.find(
    (turn) => turn.actorId === characterId && !interaction.completedActorIds.includes(turn.actorId),
  );
  const turnMode = requestTurnMode(interactionTurn?.role, playerInput);
  const { focusedResponse, orientationMayContinue } = playerResponseFocus(interaction, turnMode);
  const actorEvents = relevantWorldEvents(state, actor);
  const hasPreviousActorEvent = actorEvents.some((event) => event.actorId === characterId);
  const allowedActions = requestActions(
    state,
    actor,
    playerInput,
    hasPreviousActorEvent,
    turnMode,
    focusedResponse,
    orientationMayContinue,
  );
  const replyEvent = requestReplyEvent(state, characterId, interactionTurn?.role);
  const allowedEffects = requestEffects(turnMode, allowedActions);
  const supporting = act3SupportingActors(state, actor);
  const responseExpectation = act3ResponseExpectation(
    interactionTurn?.role,
    interaction?.responseNeed,
  );
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    simulationTimeMs: state.simulationTimeMs,
    turnMode,
    sceneContinuation: interaction?.sceneContinuation ?? 'continue',
    interaction: act3InteractionContext(state, characterId, interactionTurn),
    followup: buildWorldFollowupContext(state, actor, interactionTurn?.role, allowedActions),
    actor: buildAiWorldActorContext(state, actor),
    supportingActors: supporting.contexts,
    requiredSceneSpeakerIds: requiredAiWorldSceneSpeakerIds(
      state,
      actor.characterId,
      supporting.characters.map((character) => character.characterId),
    ),
    presentCharacters: buildAiWorldPresentCharacters(state, actor),
    encounterableCharacters: encounterableCharacters(state, actor),
    visibleEvents: actorEvents.map((event) => ({
      eventId: event.eventId,
      actorId: event.actorId,
      beats: event.beats,
    })),
    replyToEvent: visibleReplyEvent(replyEvent),
    responseExpectation,
    sceneKnowledge: null,
    currentAttractor: null,
    mayAdvanceAttractor: false,
    allowedActions,
    allowedEffects,
    continuityCreationIds: buildContinuityCreationIds(actor, state.revision + 1, allowedEffects),
    constraints: act3WorldRequestConstraints(
      state,
      actor,
      playerInput,
      hasPreviousActorEvent,
      turnMode,
    ),
    ...(playerInput === undefined ? {} : { playerInput }),
    repairOfRequestId: null,
  });
}
