import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../../packages/contracts/src/index';

export function continuityResponse(
  request: AiWorldEvolutionRequest,
  overrides: Record<string, unknown>,
) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: request.allowedActions[0]!.actionTag,
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: [],
        text: '我已听清此事。',
      },
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        text: `${request.actor.displayName}郑重看向亲卫。`,
      },
    ],
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '郑重',
    destinationLocationId: null,
    completedActionTag: null,
    progressionAttractorId: null,
    nextDecisionInMs: 45_000,
    ...overrides,
  });
}
