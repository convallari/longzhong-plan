import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../../packages/contracts/src/index';

function supportingUpdates(request: AiWorldEvolutionRequest, speakerIds: readonly string[]) {
  return (request.supportingActors ?? [])
    .filter((supporting) => speakerIds.includes(supporting.actor.characterId))
    .map((supporting) => ({
      actorId: supporting.actor.characterId,
      interactionObligationResolution:
        supporting.interaction?.obligationId == null ? null : ('answered' as const),
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: supporting.actor.emotionalState,
    }));
}

export function responseFor(
  request: AiWorldEvolutionRequest,
  actionTag = 'world-action.act3.respond-to-player',
  overrides: Record<string, unknown> = {},
): AiWorldEvolutionResponse {
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag);
  const resolutionKind =
    action?.kind === 'player_action_result'
      ? ('player_action_result' as const)
      : action?.kind === 'speak' && action.completion === 'open'
        ? ('scene_response' as const)
        : ('world_action_result' as const);
  const phase: 'action_result' | 'current_scene' =
    resolutionKind === 'scene_response' ? 'current_scene' : 'action_result';
  const speakerIds =
    (request.requiredSceneSpeakerIds?.length ?? 0) > 0
      ? request.requiredSceneSpeakerIds!
      : action?.presentation === 'dialogue'
        ? [request.actor.characterId]
        : [];
  const dialogueBeats = speakerIds.map((speakerId) => ({
    kind: 'dialogue' as const,
    phase,
    speakerId,
    addressedCharacterIds:
      speakerId === request.actor.characterId ? (action?.requiredFollowupCharacterIds ?? []) : [],
    text: '我会依照当前所知回应。',
  }));
  const beats =
    action?.presentation === 'stage_direction'
      ? [
          {
            kind: 'stage_direction' as const,
            phase,
            depictedCharacterIds: [request.actor.characterId],
            text: '眼前的人依照当前所知作出可观察行动。',
          },
          ...dialogueBeats,
        ]
      : [
          ...dialogueBeats,
          {
            kind: 'stage_direction' as const,
            phase,
            depictedCharacterIds: [request.actor.characterId],
            text: '他的行动发生在当前地点，没有替任何人越权。',
          },
        ];
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag,
    resolution: { kind: resolutionKind, status: 'success' },
    beats,
    establishedCharacterIds: action?.establishCharacterIds ?? [],
    responseRequiredFromCharacterIds: action?.requiredFollowupCharacterIds ?? [],
    interactionObligationKind: action?.interactionObligationKind ?? null,
    interactionObligationResolution: request.interaction?.obligationId != null ? 'answered' : null,
    timeAdvanceMs: 1_000,
    evidence: request.playerInput
      ? [{ kind: 'considered_expression', summary: '这句话与眼前准备有关' }]
      : [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: supportingUpdates(request, speakerIds),
    relationshipAttitudeUpdate: null,
    emotionalState: '专注于眼前事务',
    destinationLocationId: null,
    nextDecisionInMs: 5_000,
    ...overrides,
  };
}
