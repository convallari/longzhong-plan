import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  recordCampaignPlayerInput,
} from '../../packages/game-domain/src/index';

function actionRequest(state: WorldState, suffix: string, playerText: string) {
  const recorded = recordCampaignPlayerInput(
    state,
    `command.player-action-consequence.${suffix}`,
    playerText,
    'player_action',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    `request.player-action-consequence.${suffix}.arbitration`,
  );
  const arbitrated = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'action',
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
  });
  return {
    arbitrated,
    request: buildCampaignWorldEvolutionRequest(
      arbitrated,
      `request.player-action-consequence.${suffix}.world`,
      'xu-shu',
      playerText,
    ),
  };
}

function baseResponse(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: request.allowedActions[0]!.actionTag,
    resolution: { kind: 'player_action_result', status: 'blocked' },
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: ['player', request.actor.characterId],
        text: '你强行逼近时被当面拦住，现场没有恢复原先的松弛。',
      },
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '止步。',
      },
    ],
    establishedCharacterIds: [],
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 1_000,
    evidence: [{ kind: 'overreach', summary: '亲卫无视军令强行持械逼近。' }],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [
      {
        intentionId: request.continuityCreationIds.intentionId!,
        summary: '防备亲卫再次越过军令持械逼近',
        urgency: 'high',
        status: 'active',
      },
    ],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: 'wary',
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  };
}

describe('player action character consequences', () => {
  it('persists a consequential blocked action for the next related attempt', () => {
    const first = actionRequest(
      createCampaignWorldInitialState(),
      'first',
      '越过军令强行拔刀逼近主责人物',
    );
    const trustBefore = first.arbitrated.characterStates.find(
      (character) => character.characterId === first.request.actor.characterId,
    )!.trustToPlayer;
    const afterFirst = applyCampaignWorldProposal(
      first.arbitrated,
      first.request,
      baseResponse(first.request),
    );
    const actorAfterFirst = afterFirst.characterStates.find(
      (character) => character.characterId === first.request.actor.characterId,
    )!;
    expect(actorAfterFirst.trustToPlayer).toBe(trustBefore - 4);
    expect(actorAfterFirst.relationshipToPlayer.attitude).toBe('wary');
    expect(actorAfterFirst.trustEvidence.at(-1)).toMatchObject({ kind: 'overreach', delta: -4 });

    const repeated = actionRequest(afterFirst, 'repeated', '再次越过阻拦持械逼近');
    expect(repeated.request.actor.relationshipAttitude).toBe('wary');
    expect(repeated.request.actor.intentions).toContainEqual(
      expect.objectContaining({ summary: '防备亲卫再次越过军令持械逼近' }),
    );
    expect(repeated.request.visibleEvents).toContainEqual(
      expect.objectContaining({
        actorId: 'player',
        beats: [expect.objectContaining({ text: '越过军令强行拔刀逼近主责人物' })],
      }),
    );
    expect(repeated.request.constraints.join('\n')).toContain('重复或延续');
    expect(repeated.request.constraints.join('\n')).toContain('不能重演上一次');
  });
});
