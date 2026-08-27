import { characterContinuityProfile } from '@longzhong/chapter-content';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  parseAiSceneArbitrationRequest,
  parseAiSceneArbitrationResponse,
  parseWorldState,
  type AiSceneArbitrationRequest,
  type CharacterId,
  type WorldInteractionTurn,
  type WorldState,
} from '@longzhong/contracts';

import { currentCampaignHook, nextCampaignMilestone } from './campaign-ai';

function namedIn(text: string, characterId: CharacterId) {
  const displayName = characterContinuityProfile(characterId)?.displayName;
  return displayName !== undefined && text.includes(displayName);
}

export function buildCampaignSceneArbitrationRequest(
  state: WorldState,
  requestId: string,
): AiSceneArbitrationRequest {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.stage !== 'awaiting_arbitration') {
    throw new Error('World has no interaction awaiting arbitration');
  }
  const trigger = state.eventLog.find((event) => event.eventId === interaction.triggerEventId);
  if (trigger === undefined || trigger.actorId !== 'player') {
    throw new Error('World trigger is invalid');
  }
  const text = trigger.beats.map((beat) => beat.text).join(' ');
  const hook = currentCampaignHook(state);
  const milestone = nextCampaignMilestone(state);
  const presentCharacters = state.characterStates.filter(
    (character) => character.present && character.locationId === state.playerState.locationId,
  );
  const milestoneOwnerIsPresent = presentCharacters.some(
    (character) => character.characterId === milestone?.ownerCharacterId,
  );
  const sceneLeadId = milestoneOwnerIsPresent
    ? milestone?.ownerCharacterId
    : hook?.ownerCharacterId;
  const milestonePressure =
    milestone === null
      ? 0
      : (state.attractors.find((item) => item.attractorId === milestone.attractorId)?.pressure ??
        0);
  return parseAiSceneArbitrationRequest({
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    interactionId: interaction.interactionId,
    triggerEvent: { eventId: trigger.eventId, actorId: 'player', kind: trigger.kind, text },
    visibleEvents: state.eventLog
      .filter((event) => event.visibility === 'character_experience')
      .slice(-12)
      .map((event) => ({
        eventId: event.eventId,
        actorId: event.actorId,
        kind: event.kind,
        text: event.beats.map((beat) => beat.text).join(' '),
      })),
    sceneObjective: hook?.tension ?? '继续当前世界现场',
    historyPressure: milestonePressure,
    candidates: presentCharacters.map((character) => {
      const profile = characterContinuityProfile(character.characterId)!;
      return {
        characterId: character.characterId,
        publicRole: profile.publicRole,
        baseRelationToPlayer: profile.baseRelationToPlayer,
        relationshipAttitude: character.relationshipToPlayer.attitude,
        activeIntentions: character.intentions
          .filter((intention) => intention.status === 'active')
          .map((intention) => intention.summary),
        reactionTraits: profile.reactionTraits,
        explicitlyAddressed: namedIn(text, character.characterId),
        recentInterlocutor: false,
        sceneLead: character.characterId === sceneLeadId,
        alreadyResponded: interaction.completedActorIds.includes(character.characterId),
      };
    }),
    repairOfRequestId: null,
  });
}

export function commitCampaignSceneArbitration(
  state: WorldState,
  request: AiSceneArbitrationRequest,
  responseInput: unknown,
): WorldState {
  const response = assertAiSceneArbitrationMatchesRequest(
    request,
    parseAiSceneArbitrationResponse(responseInput),
  );
  if (state.activeInteraction?.interactionId !== request.interactionId) {
    throw new TypeError('AI arbitration interaction is stale');
  }
  const sceneLead = request.candidates.find((candidate) => candidate.sceneLead);
  const plannedTurns: WorldInteractionTurn[] = [...response.turns];
  if (
    response.sceneContinuation === 'continue' &&
    sceneLead !== undefined &&
    !plannedTurns.some((turn) => turn.actorId === sceneLead.characterId)
  ) {
    plannedTurns.push({
      actorId: sceneLead.characterId,
      role: 'scene_lead',
      reason: 'authority_duty',
    });
  }
  return parseWorldState({
    ...state,
    activeInteraction:
      plannedTurns.length === 0
        ? null
        : {
            ...state.activeInteraction,
            stage: 'awaiting_reactions',
            plannedTurns,
            completedActorIds: [],
            sceneActionCommitted: true,
            playerActionRequested: request.triggerEvent.kind === 'player_action',
            responseNeed: response.responseNeed,
            sceneContinuation: response.sceneContinuation,
          },
  });
}

export function nextCampaignInteractionTurn(state: WorldState) {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.stage !== 'awaiting_reactions') return null;
  const remaining = interaction.plannedTurns.filter(
    (turn) => !interaction.completedActorIds.includes(turn.actorId),
  );
  return remaining.find((turn) => turn.role === 'primary') ?? remaining[0] ?? null;
}
