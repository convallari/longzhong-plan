import { describe, expect, it } from 'vitest';

import {
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function sceneCase() {
  const request = buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    'request.world.scene-stop.1',
    'liu-bei',
  );
  const action = request.allowedActions.find(
    (candidate) =>
      candidate.allowedLocationIds.length === 0 &&
      candidate.presentation === 'stage_direction' &&
      candidate.completion === 'open',
  );
  const supporting = request.supportingActors?.[0];
  if (action === undefined || supporting === undefined) {
    throw new Error('Expected one open action and one supporting actor');
  }
  return { request, action, supporting };
}

function dialogue(speakerId: string, addressedCharacterIds: readonly string[], text: string) {
  return {
    kind: 'dialogue',
    phase: 'current_scene',
    speakerId,
    addressedCharacterIds,
    text,
  } as const;
}

function supportingUpdate(
  actorId: string,
  emotionalState: string,
  interactionObligationResolution: 'answered' | null = null,
) {
  return {
    actorId,
    interactionObligationResolution,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
  } as const;
}

function responseFor(
  beats: readonly unknown[],
  updates: readonly unknown[],
  playerResponseExpectation: 'none' | 'requested' = 'none',
) {
  const { request, action } = sceneCase();
  return parseAiWorldEvolutionResponse({
    contractVersion: request.contractVersion,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: 'world_action_result', status: 'success' },
    beats,
    establishedCharacterIds: [],
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation,
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: updates,
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
  });
}

function openingBeat() {
  return {
    kind: 'stage_direction',
    phase: 'action_result',
    text: '众人停在阵前查看旗号。',
  } as const;
}

describe('AI screenplay stop ownership', () => {
  it('accepts an approved supporting actor naturally closing the visible result', () => {
    const { request, supporting } = sceneCase();
    const closedBySupportingActor = responseFor(
      [
        openingBeat(),
        dialogue(request.actor.characterId, [supporting.actor.characterId], '轻兵虽动，中军未移。'),
        dialogue(
          supporting.actor.characterId,
          [request.actor.characterId],
          '我已验过营门，先遣轻骑核验主力去向。',
        ),
      ],
      [supportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState)],
    );

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request, closedBySupportingActor).beats.at(-1),
    ).toMatchObject({ speakerId: supporting.actor.characterId });
  });

  it('also accepts the primary actor closing after a supporting actor', () => {
    const { request, supporting } = sceneCase();
    const closed = responseFor(
      [
        openingBeat(),
        dialogue(request.actor.characterId, [supporting.actor.characterId], '轻兵虽动，中军未移。'),
        dialogue(supporting.actor.characterId, [request.actor.characterId], '那该如何处置？'),
        dialogue(
          request.actor.characterId,
          [supporting.actor.characterId],
          '先守营门，再遣骑核验。',
        ),
      ],
      [supportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState)],
    );

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request, closed).beats.at(-1),
    ).toMatchObject({ speakerId: request.actor.characterId });
  });
});

describe('AI screenplay supporting actor stop shapes', () => {
  it('accepts a supporting actor dialogue followed by a visible stage-direction close', () => {
    const { request, supporting } = sceneCase();
    const closedByOutcome = responseFor(
      [
        openingBeat(),
        dialogue(request.actor.characterId, [supporting.actor.characterId], '轻兵虽动，中军未移。'),
        dialogue(supporting.actor.characterId, [request.actor.characterId], '我领骑兵先去探明。'),
        {
          kind: 'stage_direction',
          phase: 'action_result',
          text: '探马随即越过高地，朝阵门外沿驰去。',
        },
      ],
      [supportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState)],
    );

    expect(() =>
      assertAiWorldEvolutionResponseMatchesRequest(request, closedByOutcome),
    ).not.toThrow();
  });

  it('allows a pre-scheduled supporting actor to close an existing NPC reply obligation', () => {
    const { request, supporting } = sceneCase();
    const scheduledRequest = parseAiWorldEvolutionRequest({
      ...request,
      supportingActors: [
        {
          ...supporting,
          interaction: {
            interactionId: 'interaction.world.scene-stop',
            rootEventId: 'event.world.scene-stop.question',
            role: 'followup',
            reason: 'addressed',
            obligationId: 'obligation.world.scene-stop.answer',
            obligationKind: 'answer',
          },
        },
      ],
      requiredSceneSpeakerIds: [request.actor.characterId, supporting.actor.characterId],
    });
    const completedReply = responseFor(
      [
        openingBeat(),
        dialogue(request.actor.characterId, [supporting.actor.characterId], '军士可已约束妥当？'),
        dialogue(supporting.actor.characterId, [request.actor.characterId], '已经约束妥当。'),
      ],
      [supportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState, 'answered')],
    );

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(scheduledRequest, completedReply).beats.at(-1),
    ).toMatchObject({ speakerId: supporting.actor.characterId });
  });

  it('allows a supporting actor to own the stop when explicitly waiting for the player', () => {
    const { request, supporting } = sceneCase();
    const playerWait = responseFor(
      [
        openingBeat(),
        dialogue(request.actor.characterId, [supporting.actor.characterId], '也听听亲卫判断。'),
        dialogue(supporting.actor.characterId, ['player'], '亲卫，依你所见如何？'),
      ],
      [supportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState)],
      'requested',
    );

    expect(
      assertAiWorldEvolutionResponseMatchesRequest(request, playerWait).playerResponseExpectation,
    ).toBe('requested');
  });
});
