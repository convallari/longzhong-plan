import { ACT3_HISTORY_ATTRACTORS } from '@longzhong/chapter-content';
import {
  assertAiWorldEvolutionResponseMatchesRequest,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type CharacterId,
  type HistoryAttractorProgress,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';
import { act3EncounterFactId, act3VisibleLocalCharacterIds } from './act3-presence';
import { ACT3_ADVANCE_STORY_ACTION, act3StoryProgressionDestination } from './act3-progression';
import {
  updateCharactersAfterProposal,
  validateStructuredTransitions,
} from './proposal-continuity';
import { interactionAfterProposal } from './proposal-interaction';

function dialogueAudience(
  beats: AiWorldEvolutionResponse['beats'],
): readonly (CharacterId | 'player')[] {
  return [
    ...new Set(
      beats.flatMap((beat) => (beat.kind === 'dialogue' ? beat.addressedCharacterIds : [])),
    ),
  ];
}

function dialogueSummary(beats: AiWorldEvolutionResponse['beats']): string {
  return beats
    .filter((beat) => beat.kind === 'dialogue')
    .map((beat) => beat.text)
    .join(' ')
    .slice(0, 240);
}

export function progressAct3AttractorAtTime(
  progress: HistoryAttractorProgress,
  simulationTimeMs: number,
): HistoryAttractorProgress {
  if (progress.status === 'satisfied') return progress;
  const definition = ACT3_HISTORY_ATTRACTORS.find(
    (candidate) => candidate.attractorId === progress.attractorId,
  );
  if (definition === undefined) return progress;
  const pressure =
    simulationTimeMs <= definition.targetTimeMs
      ? 0
      : simulationTimeMs >= definition.latestTimeMs
        ? 100
        : Math.round(
            ((simulationTimeMs - definition.targetTimeMs) /
              (definition.latestTimeMs - definition.targetTimeMs)) *
              100,
          );
  return { ...progress, pressure, status: pressure === 100 ? 'bridging' : 'pending' };
}

function minimumNarrativeTimeForAction(actionTag: string): number {
  const attractorIndex: Readonly<Record<string, number>> = {
    'world-action.act3.confirm-first-visit-absence': 0,
    'world-action.act3.confirm-second-visit-absence': 1,
    'world-action.act3.liu-bei-write-letter': 2,
    'world-action.act3.zhuge-jun-receive-letter': 2,
    'world-action.act3.decide-third-visit': 3,
  };
  const index = attractorIndex[actionTag];
  return index === undefined ? 0 : ACT3_HISTORY_ATTRACTORS[index]!.earliestTimeMs;
}

function nextEventId(state: WorldState) {
  return stableId.domainEvent(`event.world.${state.revision + 1}`);
}

function satisfyAttractor(
  attractors: readonly HistoryAttractorProgress[],
  attractorId: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  return attractors.map((item) =>
    item.attractorId === attractorId
      ? { ...item, status: 'satisfied' as const, pressure: 100, satisfiedByEventId: eventId }
      : item,
  );
}

export function applyAct3HardAction(
  state: WorldState,
  actionTag: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  let facts = { ...state.facts };
  let attractors = [...state.attractors];
  let sceneId = state.sceneId;
  if (actionTag === 'world-action.act3.confirm-first-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 1 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.first-visit-absence', eventId);
    sceneId = stableId.scene('scene.act3.between-visits');
  } else if (actionTag === 'world-action.act3.confirm-second-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 2 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.second-visit-absence', eventId);
    sceneId = stableId.scene('scene.act3.second-visit-cottage');
  } else if (actionTag === 'world-action.act3.liu-bei-write-letter') {
    facts = { ...facts, 'fact.act3.letter-written-by-liu-bei': true };
  } else if (actionTag === 'world-action.act3.zhuge-jun-receive-letter') {
    facts = { ...facts, 'fact.act3.letter-received-by-zhuge-jun': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.liu-bei-letter', eventId);
    sceneId = stableId.scene('scene.act3.return-after-second-visit');
  } else if (actionTag === 'world-action.act3.decide-third-visit') {
    facts = { ...facts, 'fact.act3.third-visit-decided': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.decide-third-visit', eventId);
    sceneId = stableId.scene('scene.act3.complete');
  } else if (actionTag === 'world-action.act3.prepare-second-visit') {
    facts = { ...facts, 'fact.act3.second-visit-prepared': true };
  } else if (actionTag === 'world-action.act3.raise-snow-objection') {
    facts = { ...facts, 'fact.act3.snow-objection-addressed': true };
  }
  return { facts, attractors, sceneId };
}

export function moveAct3WorldGroup(
  state: WorldState,
  actor: WorldCharacterState,
  destination: string | null,
) {
  if (destination === null) {
    return {
      playerState: state.playerState,
      characters: state.characterStates,
      facts: state.facts,
      sceneId: state.sceneId,
    };
  }
  const source = actor.locationId;
  const leadingGroup = actor.characterId === 'liu-bei';
  const visibleLocalIds = act3VisibleLocalCharacterIds(state, destination);
  const characters = state.characterStates.map((character) => {
    if (character.characterId === actor.characterId) {
      return {
        ...character,
        locationId: destination,
        present: leadingGroup ? character.present : false,
      };
    }
    if (
      leadingGroup &&
      character.memoryDepth === 'core' &&
      character.present &&
      character.locationId === source
    ) {
      return { ...character, locationId: destination };
    }
    if (leadingGroup && character.memoryDepth !== 'core') {
      const present = visibleLocalIds.has(character.characterId);
      return {
        ...character,
        present,
        nextDecisionAtMs: present ? 0 : character.nextDecisionAtMs,
      };
    }
    return character;
  });
  const departedAfterFirstVisit =
    leadingGroup &&
    source === ACT3_WORLD_LOCATIONS.cottage &&
    destination !== ACT3_WORLD_LOCATIONS.cottage &&
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied';
  const arrivedForSecondVisit =
    leadingGroup &&
    destination === ACT3_WORLD_LOCATIONS.cottage &&
    state.facts['fact.act3.returned-after-first-visit'] === true &&
    state.attractors[1]?.status !== 'satisfied';
  return {
    playerState:
      leadingGroup && state.playerState.locationId === source
        ? { ...state.playerState, locationId: destination }
        : state.playerState,
    characters,
    facts: {
      ...state.facts,
      ...(departedAfterFirstVisit ? { 'fact.act3.returned-after-first-visit': true } : {}),
      ...(arrivedForSecondVisit ? { 'fact.act3.second-visit-arrived': true } : {}),
    },
    sceneId: arrivedForSecondVisit
      ? stableId.scene('scene.act3.second-visit-arrival')
      : state.sceneId,
  };
}

function validateAddressedCharacters(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
): void {
  const establishedIds = new Set(response.establishedCharacterIds ?? []);
  const addressedIds = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? beat.addressedCharacterIds : [],
  );
  for (const addressedId of addressedIds) {
    if (addressedId === 'player') {
      if (state.playerState.locationId !== actor.locationId) {
        throw new TypeError('World proposal addresses the player outside the current scene');
      }
      continue;
    }
    const addressed = state.characterStates.find(
      (character) => character.characterId === addressedId,
    );
    if (
      addressed === undefined ||
      (!addressed.present && !establishedIds.has(addressedId)) ||
      addressed.locationId !== actor.locationId
    ) {
      throw new TypeError('World proposal addresses an unavailable character');
    }
  }
}

function validateAct3ProposalSemantics(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldCharacterState {
  const issues: string[] = [];
  if (response.evidence.length > 0 && request.playerInput === undefined) {
    issues.push('Trust evidence requires a player interaction');
  }
  const actor = state.characterStates.find(
    (character) => character.characterId === request.actor.characterId && character.present,
  );
  if (actor === undefined) throw new TypeError('World proposal actor is not present');
  try {
    validateStructuredTransitions(state, actor, request, response);
  } catch (error) {
    issues.push(error instanceof Error ? error.message : 'World proposal continuity is invalid');
  }
  try {
    validateAddressedCharacters(state, actor, response);
  } catch (error) {
    issues.push(error instanceof Error ? error.message : 'World proposal audience is invalid');
  }
  if (issues.length > 0) {
    throw new TypeError(`World proposal semantic validation failed: ${issues.join('; ')}`);
  }
  return actor;
}

function buildProposalEvent(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  actor: WorldCharacterState,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
  occurredAtMs: number,
) {
  const startsInteraction =
    state.activeInteraction === null && response.responseRequiredFromCharacterIds.length > 0;
  const startedInteractionId = startsInteraction ? `interaction.world.${revision}` : null;
  const hasDialogue = response.beats.some((beat) => beat.kind === 'dialogue');
  return {
    eventId,
    revision,
    occurredAtMs,
    kind: hasDialogue ? ('npc_utterance' as const) : ('npc_action' as const),
    visibility: 'character_experience' as const,
    actorId: actor.characterId,
    audienceCharacterIds: dialogueAudience(response.beats),
    actionTag: response.actionTag,
    beats: response.beats,
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId:
      response.actionTag === ACT3_ADVANCE_STORY_ACTION
        ? act3StoryProgressionDestination(state, actor)
        : response.destinationLocationId,
    establishedCharacterIds: response.establishedCharacterIds ?? [],
    interactionId:
      request.interaction?.interactionId ??
      state.activeInteraction?.interactionId ??
      startedInteractionId,
    rootEventId: startsInteraction
      ? eventId
      : request.interaction === null
        ? (state.activeInteraction?.triggerEventId ?? null)
        : stableId.domainEvent(request.interaction.rootEventId),
    turnRole:
      request.turnMode === 'observer_reaction'
        ? ('observer_reaction' as const)
        : request.turnMode === 'npc_reply'
          ? ('followup_response' as const)
          : request.turnMode === 'player_reply'
            ? ('primary_response' as const)
            : request.turnMode === 'story_advance'
              ? ('scene_action' as const)
              : ('autonomous' as const),
  };
}

function establishEncounteredCharacters(
  state: WorldState,
  characters: readonly WorldCharacterState[],
  actor: WorldCharacterState,
  characterIds: readonly ReturnType<typeof stableId.character>[],
) {
  const ids = new Set(characterIds);
  const facts = { ...state.facts };
  for (const characterId of ids) {
    const factId = act3EncounterFactId(characterId);
    if (factId !== null) facts[factId] = true;
  }
  return {
    facts,
    characters: characters.map((character) =>
      ids.has(character.characterId)
        ? {
            ...character,
            locationId: actor.locationId,
            present: true,
            nextDecisionAtMs: state.simulationTimeMs,
          }
        : character,
    ),
  };
}

function proposalObligationResolutions(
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

function interactionObligationsAfterProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  let obligations = [...state.interactionObligations];
  const resolutions = proposalObligationResolutions(request, response);
  if (resolutions.length > 0) {
    obligations = obligations.map((obligation) => {
      const matching = resolutions.filter(
        (resolution) =>
          obligation.status === 'open' &&
          resolution.obligationId === obligation.obligationId &&
          obligation.targetCharacterIds.includes(resolution.actorId),
      );
      if (matching.length === 0) return obligation;
      const resolvedTargetCharacterIds = [
        ...obligation.resolvedTargetCharacterIds,
        ...matching.map((resolution) => resolution.actorId),
      ].filter((characterId, index, values) => values.indexOf(characterId) === index);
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
  }
  if (
    response.interactionObligationKind !== null &&
    response.interactionObligationKind !== undefined &&
    response.responseRequiredFromCharacterIds.length > 0
  ) {
    obligations.push({
      obligationId: `obligation.world.${state.revision + 1}`,
      sourceEventId: eventId,
      kind: response.interactionObligationKind,
      targetCharacterIds: response.responseRequiredFromCharacterIds,
      resolvedTargetCharacterIds: [],
      resolutionEventIds: [],
      resolutionKinds: [],
      status: 'open',
      summary: dialogueSummary(response.beats),
    });
  }
  return obligations;
}

export function applyAct3WorldProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.revision !== request.worldRevision)
    throw new TypeError('World request revision is stale');
  assertAiWorldEvolutionResponseMatchesRequest(request, response);
  const actor = validateAct3ProposalSemantics(state, request, response);
  const eventId = nextEventId(state);
  const revision = state.revision + 1;
  const occurredAtMs = Math.max(
    state.simulationTimeMs + response.timeAdvanceMs,
    minimumNarrativeTimeForAction(response.actionTag),
  );
  const event = buildProposalEvent(
    state,
    request,
    response,
    actor,
    eventId,
    revision,
    occurredAtMs,
  );
  const progressionDestination =
    response.actionTag === ACT3_ADVANCE_STORY_ACTION
      ? act3StoryProgressionDestination(state, actor)
      : response.destinationLocationId;
  const moved = moveAct3WorldGroup(state, actor, progressionDestination);
  const established = establishEncounteredCharacters(
    { ...state, facts: moved.facts },
    moved.characters,
    actor,
    response.establishedCharacterIds ?? [],
  );
  const characters = updateCharactersAfterProposal(
    established.characters,
    actor,
    response,
    eventId,
    revision,
    occurredAtMs,
  );
  const hard = applyAct3HardAction(
    { ...state, facts: established.facts },
    response.actionTag,
    eventId,
  );
  return parseWorldState({
    ...state,
    revision,
    simulationTimeMs: occurredAtMs,
    sceneId: hard.sceneId === state.sceneId ? moved.sceneId : hard.sceneId,
    playerState: moved.playerState,
    characterStates: characters,
    facts: hard.facts,
    attractors: hard.attractors.map((item) => progressAct3AttractorAtTime(item, occurredAtMs)),
    eventLog: [...state.eventLog, event],
    activeInteraction: interactionAfterProposal(state, request, response),
    interactionObligations: interactionObligationsAfterProposal(state, request, response, eventId),
  });
}
