import { characterContinuityProfile } from '@longzhong/chapter-content';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  parseAiSceneArbitrationRequest,
  parseAiSceneArbitrationResponse,
  parseWorldState,
  type AiSceneArbitrationRequest,
  type CharacterId,
  type WorldState,
} from '@longzhong/contracts';

import { currentCampaignOpportunity } from './campaign-ai';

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
  const opportunity = currentCampaignOpportunity(state);
  return parseAiSceneArbitrationRequest({
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    interactionId: interaction.interactionId,
    triggerEvent: { eventId: trigger.eventId, actorId: 'player', text },
    visibleEvents: state.eventLog
      .filter((event) => event.visibility === 'character_experience')
      .slice(-12)
      .map((event) => ({
        eventId: event.eventId,
        actorId: event.actorId,
        text: event.beats.map((beat) => beat.text).join(' '),
      })),
    sceneObjective: opportunity?.objective ?? '继续当前世界现场',
    historyPressure: Math.max(0, ...state.attractors.map((item) => item.pressure)),
    candidates: state.characterStates
      .filter(
        (character) => character.present && character.locationId === state.playerState.locationId,
      )
      .map((character) => {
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
          sceneLead: character.characterId === opportunity?.ownerCharacterId,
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
  return parseWorldState({
    ...state,
    activeInteraction:
      response.turns.length === 0
        ? null
        : {
            ...state.activeInteraction,
            stage: 'awaiting_reactions',
            plannedTurns: response.turns,
            sceneActionCommitted: true,
            playerActionRequested: response.speechAct === 'action',
          },
  });
}

export function nextCampaignInteractionTurn(state: WorldState) {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.stage !== 'awaiting_reactions') return null;
  return (
    interaction.plannedTurns.find(
      (turn) => !interaction.completedActorIds.includes(turn.actorId),
    ) ?? null
  );
}
