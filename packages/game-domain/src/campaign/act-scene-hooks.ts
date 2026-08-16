import {
  advanceWorldClock,
  advanceWorldToNextOpportunity,
  applyAct3WorldProposal,
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  commitAct3SceneArbitration,
  nextAct3WorldOpportunity,
  nextInteractionTurn,
  recordPlayerWorldInput,
  sceneActionActorId,
} from '../world';
import { type CampaignActDefinition, type CampaignSceneHookId } from '@longzhong/chapter-content';
import {
  parseAiWorldEvolutionRequest,
  parseWorldState,
  type AiSceneArbitrationRequest,
  type AiWorldContinuityCreationIds,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type CharacterId,
  type WorldState,
} from '@longzhong/contracts';

const ACT3_ATTRACTOR_PREFIX = 'attractor.act3.';

function act3View(state: WorldState): WorldState {
  return {
    ...state,
    attractors: state.attractors.filter((item) =>
      item.attractorId.startsWith(ACT3_ATTRACTOR_PREFIX),
    ),
  };
}

function mergeAct3State(campaignState: WorldState, act3State: WorldState): WorldState {
  const act3ById = new Map(act3State.attractors.map((item) => [item.attractorId, item]));
  return parseWorldState({
    ...act3State,
    attractors: campaignState.attractors.map((item) => act3ById.get(item.attractorId) ?? item),
    campaign: campaignState.campaign,
  });
}

function normalizeAct3DecisionDelays(state: WorldState): WorldState {
  return parseWorldState({
    ...state,
    characterStates: state.characterStates.map((character) =>
      character.present
        ? {
            ...character,
            nextDecisionAtMs: Math.max(0, character.nextDecisionAtMs - state.simulationTimeMs),
          }
        : character,
    ),
  });
}

function withoutKnowledgeAuthority(request: AiWorldEvolutionRequest): AiWorldEvolutionRequest {
  const allowedEffects = request.allowedEffects.filter((effect) => effect !== 'knowledge');
  const continuityCreationIds: AiWorldContinuityCreationIds = {
    ...request.continuityCreationIds,
    knowledgeId: null,
  };
  return parseAiWorldEvolutionRequest({
    ...request,
    allowedEffects,
    continuityCreationIds,
    constraints: [...request.constraints, '不得从读者过场或未进入人物亲历的事实创建人物知识。'],
  });
}

export interface ActSceneHook {
  buildEvolutionRequest(
    state: WorldState,
    requestId: string,
    actorId: CharacterId | string,
    playerInput?: string,
  ): AiWorldEvolutionRequest;
  applyEvolution(
    state: WorldState,
    request: AiWorldEvolutionRequest,
    response: AiWorldEvolutionResponse,
  ): WorldState;
  recordPlayerInput(state: WorldState, commandId: string, playerText: string): WorldState;
  buildArbitrationRequest(state: WorldState, requestId: string): AiSceneArbitrationRequest;
  commitArbitration(
    state: WorldState,
    request: AiSceneArbitrationRequest,
    response: unknown,
  ): WorldState;
  nextInteractionActor(state: WorldState): CharacterId | null;
  nextSceneActionActor(state: WorldState): CharacterId | null;
  advanceForTick(state: WorldState, elapsedMs: number): WorldState;
  advanceForContinue(state: WorldState): WorldState;
  nextOpportunityActor(state: WorldState): CharacterId | null;
}

const ACT3_OPEN_WORLD_HOOK: ActSceneHook = {
  buildEvolutionRequest: (state, requestId, actorId, playerInput) =>
    withoutKnowledgeAuthority(
      buildAct3WorldEvolutionRequest(act3View(state), requestId, actorId, playerInput),
    ),
  applyEvolution: (state, request, response) =>
    mergeAct3State(
      state,
      normalizeAct3DecisionDelays(applyAct3WorldProposal(act3View(state), request, response)),
    ),
  recordPlayerInput: recordPlayerWorldInput,
  buildArbitrationRequest: (state, requestId) =>
    buildAct3SceneArbitrationRequest(act3View(state), requestId),
  commitArbitration: (state, request, response) =>
    mergeAct3State(state, commitAct3SceneArbitration(act3View(state), request, response)),
  nextInteractionActor: (state) => nextInteractionTurn(act3View(state))?.actorId ?? null,
  nextSceneActionActor: (state) => sceneActionActorId(act3View(state)),
  advanceForTick: (state, elapsedMs) =>
    mergeAct3State(state, advanceWorldClock(act3View(state), elapsedMs)),
  advanceForContinue: (state) =>
    mergeAct3State(state, advanceWorldToNextOpportunity(act3View(state))),
  nextOpportunityActor: (state) => nextAct3WorldOpportunity(act3View(state))?.actorId ?? null,
};

const SCENE_HOOKS: Readonly<Record<CampaignSceneHookId, ActSceneHook>> = {
  act3_open_world_v6: ACT3_OPEN_WORLD_HOOK,
};

export function sceneHookFor(definition: CampaignActDefinition): ActSceneHook | null {
  return definition.sceneHookId === undefined ? null : SCENE_HOOKS[definition.sceneHookId];
}
