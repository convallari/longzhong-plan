import { characterContinuityProfile } from '@longzhong/chapter-content';
import {
  AI_WORLD_MAX_SUPPORTING_ACTORS,
  type AiWorldActorContext,
  type AiWorldPresentCharacter,
  type CharacterId,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

export function relevantWorldEvents(state: WorldState, actor: WorldCharacterState) {
  const limit = actor.memoryDepth === 'core' ? 20 : actor.memoryDepth === 'supporting' ? 10 : 5;
  return state.eventLog
    .filter(
      (event) =>
        event.visibility === 'character_experience' &&
        (event.actorId === actor.characterId ||
          event.audienceCharacterIds.includes(actor.characterId) ||
          actor.memoryEventIds.includes(event.eventId)),
    )
    .slice(-limit);
}

export function buildAiWorldActorContext(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldActorContext {
  const profile = characterContinuityProfile(actor.characterId);
  if (profile === undefined) throw new Error(`Missing character profile: ${actor.characterId}`);
  return {
    characterId: actor.characterId,
    displayName: profile.displayName,
    locationId: actor.locationId,
    publicRole: profile.publicRole,
    baseRelationToPlayer: profile.baseRelationToPlayer,
    authority: profile.authority,
    persona: profile.persona,
    values: profile.values,
    taboos: profile.taboos,
    speechStyle: profile.speechStyle,
    addressGuidance: profile.addressGuidance,
    reactionTraits: profile.reactionTraits,
    relationshipAttitude: actor.relationshipToPlayer.attitude,
    trustToPlayer: actor.trustToPlayer,
    beliefs: actor.beliefs.map(({ beliefId, proposition, confidence }) => ({
      beliefId,
      proposition,
      confidence,
    })),
    knowledge: actor.knowledge.map(({ knowledgeId, factId, sourceKind }) => ({
      knowledgeId,
      factId,
      factValue: state.facts[factId]!,
      sourceKind,
    })),
    intentions: actor.intentions.map(({ intentionId, summary, urgency, status }) => ({
      intentionId,
      summary,
      urgency,
      status,
    })),
    commitments: actor.commitments.map(({ commitmentId, summary, status }) => ({
      commitmentId,
      summary,
      status,
    })),
    unresolvedMatters: actor.unresolvedMatters.map(({ matterId, summary, status }) => ({
      matterId,
      summary,
      status,
    })),
    emotionalState: actor.emotionalState,
    // Event prose is carried once by AiWorldEvolutionRequest.visibleEvents.
    relevantMemories: [],
  };
}

export function buildAiWorldPresentCharacters(
  state: WorldState,
  actor: WorldCharacterState,
): readonly AiWorldPresentCharacter[] {
  return state.characterStates
    .filter((candidate) => candidate.present && candidate.locationId === actor.locationId)
    .map((candidate) => {
      const profile = characterContinuityProfile(candidate.characterId);
      if (profile === undefined) {
        throw new Error(`Missing character profile: ${candidate.characterId}`);
      }
      return {
        characterId: candidate.characterId,
        displayName: profile.displayName,
        publicRole: profile.publicRole,
      };
    });
}

export function selectAiWorldSupportingCharacters(
  state: WorldState,
  actor: WorldCharacterState,
): readonly WorldCharacterState[] {
  const plannedIds =
    state.activeInteraction?.plannedTurns
      .filter(
        (turn) =>
          turn.actorId !== actor.characterId &&
          !state.activeInteraction?.completedActorIds.includes(turn.actorId),
      )
      .map((turn) => turn.actorId) ?? [];
  const presentIds = state.characterStates
    .filter(
      (candidate) =>
        candidate.characterId !== actor.characterId &&
        candidate.present &&
        candidate.locationId === actor.locationId,
    )
    .map((candidate) => candidate.characterId);
  const orderedIds = [...new Set([...plannedIds, ...presentIds])];
  if (orderedIds.length > AI_WORLD_MAX_SUPPORTING_ACTORS) {
    throw new RangeError(
      `World scene has more than ${AI_WORLD_MAX_SUPPORTING_ACTORS} supporting characters`,
    );
  }
  return orderedIds.map((characterId) =>
    state.characterStates.find((candidate) => candidate.characterId === characterId)!,
  );
}

export function requiredAiWorldSceneSpeakerIds(
  state: WorldState,
  actorId: CharacterId,
  supportingActorIds: readonly CharacterId[],
): readonly CharacterId[] {
  if (state.activeInteraction === null) return [];
  const actorTurn = state.activeInteraction.plannedTurns.find(
    (turn) =>
      turn.actorId === actorId && !state.activeInteraction?.completedActorIds.includes(actorId),
  );
  if (actorTurn === undefined || actorTurn.role === 'interjector') return [];
  const approved = new Set([actorId, ...supportingActorIds]);
  return state.activeInteraction.plannedTurns
    .filter(
      (turn) =>
        approved.has(turn.actorId) &&
        turn.role !== 'interjector' &&
        !state.activeInteraction?.completedActorIds.includes(turn.actorId),
    )
    .map((turn) => turn.actorId);
}
