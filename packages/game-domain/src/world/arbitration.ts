import { ACT3_HISTORY_ATTRACTORS, characterContinuityProfile } from '@longzhong/chapter-content';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  parseAiSceneArbitrationRequest,
  parseAiSceneArbitrationResponse,
  parseWorldState,
  stableId,
  type AiSceneArbitrationRequest,
  type CharacterId,
  type WorldState,
} from '@longzhong/contracts';

const ADDRESS_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'liu-bei': ['刘备', '刘使君', '主公'],
  'guan-yu': ['关羽', '关云长', '云长', '关将军'],
  'zhang-fei': ['张飞', '张翼德', '翼德', '张将军', '三将军'],
  'zhuge-jun': ['诸葛均', '诸葛先生'],
};

function firstAliasIndex(text: string, aliases: readonly string[]): number {
  const indexes = aliases.map((alias) => text.indexOf(alias)).filter((index) => index >= 0);
  return indexes.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...indexes);
}

function sceneLeadId(state: WorldState): CharacterId | null {
  if (
    state.facts['fact.act3.letter-written-by-liu-bei'] === true &&
    state.facts['fact.act3.letter-received-by-zhuge-jun'] !== true
  ) {
    return 'zhuge-jun' as CharacterId;
  }
  if (
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.second-visit-arrived'] === true
  ) {
    return 'zhuge-jun' as CharacterId;
  }
  const next = state.attractors.find((attractor) => attractor.status !== 'satisfied');
  return (
    ACT3_HISTORY_ATTRACTORS.find((definition) => definition.attractorId === next?.attractorId)
      ?.ownerCharacterId ?? null
  );
}

function recentInterlocutorId(state: WorldState): string | null {
  for (const event of [...state.eventLog].slice(0, -1).reverse()) {
    const dialogue = [...event.beats].reverse().find((beat) => beat.kind === 'dialogue');
    if (dialogue?.kind === 'dialogue') return dialogue.speakerId;
  }
  return null;
}

function objective(state: WorldState): string {
  const next = state.attractors.find((attractor) => attractor.status !== 'satisfied');
  const definition = ACT3_HISTORY_ATTRACTORS.find(
    (candidate) => candidate.attractorId === next?.attractorId,
  );
  return definition?.label ?? '在不越过人物权责的前提下处理当前现场';
}

export function buildAct3SceneArbitrationRequest(
  state: WorldState,
  requestId: string,
): AiSceneArbitrationRequest {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.stage !== 'awaiting_arbitration') {
    throw new Error('World has no interaction awaiting arbitration');
  }
  const trigger = state.eventLog.find((event) => event.eventId === interaction.triggerEventId);
  if (trigger === undefined || trigger.actorId !== 'player') {
    throw new Error('World interaction trigger is invalid');
  }
  const leadId = sceneLeadId(state);
  const recentId = recentInterlocutorId(state);
  const candidates = state.characterStates
    .filter(
      (character) => character.present && character.locationId === state.playerState.locationId,
    )
    .map((character) => {
      const profile = characterContinuityProfile(character.characterId);
      if (profile === undefined)
        throw new Error(`Missing character profile: ${character.characterId}`);
      return {
        characterId: character.characterId,
        publicRole: profile.publicRole,
        baseRelationToPlayer: profile.baseRelationToPlayer,
        relationshipAttitude: character.relationshipToPlayer.attitude,
        activeIntentions: character.intentions
          .filter((intention) => intention.status === 'active')
          .map((intention) => `${intention.urgency}：${intention.summary}`),
        reactionTraits: profile.reactionTraits,
        explicitlyAddressed: Number.isFinite(
          firstAliasIndex(
            trigger.beats.map((beat) => beat.text).join(' '),
            ADDRESS_ALIASES[character.characterId] ?? [],
          ),
        ),
        recentInterlocutor: recentId === character.characterId,
        sceneLead: leadId === character.characterId,
        alreadyResponded: interaction.completedActorIds.includes(character.characterId),
      };
    });
  return parseAiSceneArbitrationRequest({
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    interactionId: interaction.interactionId,
    triggerEvent: {
      eventId: trigger.eventId,
      actorId: trigger.actorId,
      text: trigger.beats.map((beat) => beat.text).join(' '),
    },
    visibleEvents: state.eventLog
      .slice(0, -1)
      .slice(-12)
      .map((event) => ({
        eventId: event.eventId,
        actorId: event.actorId,
        text: event.beats.map((beat) => beat.text).join(' '),
      })),
    sceneObjective: objective(state),
    historyPressure: Math.max(0, ...state.attractors.map((attractor) => attractor.pressure)),
    candidates,
    repairOfRequestId: null,
  });
}

export function commitAct3SceneArbitration(
  state: WorldState,
  request: AiSceneArbitrationRequest,
  responseInput: unknown,
): WorldState {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.interactionId !== request.interactionId) {
    throw new TypeError('AI arbitration interaction is stale');
  }
  const response = assertAiSceneArbitrationMatchesRequest(
    request,
    parseAiSceneArbitrationResponse(responseInput),
  );
  const focusEventId = stableId.domainEvent(
    response.continuationEventId ?? interaction.triggerEventId,
  );
  return parseWorldState({
    ...state,
    eventLog: state.eventLog.map((event) =>
      event.eventId === interaction.triggerEventId
        ? { ...event, campaignEvidenceCandidate: response.contributionPotential }
        : event,
    ),
    activeInteraction: {
      ...interaction,
      stage: response.turns.length === 0 ? 'awaiting_scene_action' : 'awaiting_reactions',
      plannedTurns: response.turns,
      playerActionRequested: response.speechAct === 'action',
      speechAct: response.speechAct,
      playerNeedsOrientation: response.playerNeedsOrientation,
      focusEventId,
      contributionPotential: response.contributionPotential,
      responseNeed: response.responseNeed,
      sceneContinuation: response.sceneContinuation,
    },
  });
}

export function nextInteractionTurn(state: WorldState) {
  const interaction = state.activeInteraction;
  if (interaction === null || interaction.stage !== 'awaiting_reactions') return null;
  const remaining = interaction.plannedTurns.filter(
    (turn) => !interaction.completedActorIds.includes(turn.actorId),
  );
  return remaining.find((turn) => turn.role === 'primary') ?? remaining[0] ?? null;
}

export function sceneActionActorId(state: WorldState): CharacterId | null {
  const lead = sceneLeadId(state);
  if (lead === null) return null;
  const actor = state.characterStates.find(
    (character) =>
      character.characterId === lead &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  return actor?.characterId ?? null;
}
