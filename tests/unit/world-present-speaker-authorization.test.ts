import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
  type CharacterId,
} from '../../packages/contracts/src/index';
import {
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  recordCampaignPlayerInput,
} from '../../packages/game-domain/src/index';
import { continuityResponse } from './support/world-continuity-response';

const PRESENT_IDS = ['liu-bei', 'guan-yu', 'zhang-fei', 'zhuge-liang'] as const;

function fourCharacterScene(reverseCharacters = false) {
  const initial = createCampaignWorldInitialState();
  const presentIds = new Set<string>(PRESENT_IDS);
  const characterStates = initial.characterStates.map((character) => ({
    ...character,
    present: presentIds.has(character.characterId),
    locationId: presentIds.has(character.characterId)
      ? initial.playerState.locationId
      : character.locationId,
  }));
  return parseWorldState({
    ...initial,
    characterStates: reverseCharacters ? [...characterStates].reverse() : characterStates,
  });
}

function requestForZhangFei(reverseCharacters = false) {
  return buildCampaignWorldEvolutionRequest(
    fourCharacterScene(reverseCharacters),
    `request.present-speakers.${reverseCharacters ? 'reversed' : 'normal'}`,
    'zhang-fei',
  );
}

function supportingIds(reverseCharacters = false): readonly CharacterId[] {
  return requiredSupportingActors(requestForZhangFei(reverseCharacters)).map(
    (supporting) => supporting.actor.characterId,
  );
}

function requiredSupportingActors(request: AiWorldEvolutionRequest) {
  if (request.supportingActors === undefined) throw new Error('Expected supporting actors');
  return request.supportingActors;
}

function neutralSupportingUpdate(
  request: ReturnType<typeof requestForZhangFei>,
  actorId: CharacterId,
) {
  const supporting = requiredSupportingActors(request).find(
    (candidate) => candidate.actor.characterId === actorId,
  )!;
  return {
    actorId,
    interactionObligationResolution: null,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: supporting.actor.emotionalState,
  };
}

describe('present character speaker authorization', () => {
  it('gives every co-located present NPC an independent supporting actor context', () => {
    expect(new Set(supportingIds())).toEqual(
      new Set(['liu-bei', 'guan-yu', 'zhuge-liang'].map(stableId.character)),
    );
  });

  it('does not change speaker eligibility when character storage order changes', () => {
    expect(new Set(supportingIds(true))).toEqual(new Set(supportingIds(false)));
  });

  it('keeps every present NPC eligible while a narrower player interaction is active', () => {
    const recorded = recordCampaignPlayerInput(
      fourCharacterScene(),
      'command.present-speakers.active-interaction',
      '我有一事想说。',
      'player_utterance',
    );
    const arbitration = buildCampaignSceneArbitrationRequest(
      recorded,
      'request.present-speakers.active-interaction.arbitration',
    );
    const active = commitCampaignSceneArbitration(recorded, arbitration, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: arbitration.requestId,
      basedOnRevision: arbitration.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'zhang-fei', role: 'primary', reason: 'addressed' }],
    });
    const request = buildCampaignWorldEvolutionRequest(
      active,
      'request.present-speakers.active-interaction.world',
      'zhang-fei',
      '我有一事想说。',
    );

    expect(
      new Set(requiredSupportingActors(request).map((supporting) => supporting.actor.characterId)),
    ).toEqual(new Set(['liu-bei', 'guan-yu', 'zhuge-liang'].map(stableId.character)));
  });
});

describe('present character dialogue validation', () => {
  it('accepts a natural exchange among all present NPCs with separate continuity updates', () => {
    const request = requestForZhangFei();
    const supportingActors = requiredSupportingActors(request);
    const response = continuityResponse(request, {
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [supportingActors[1]!.actor.characterId],
          text: '二哥，你看此事如何？',
        },
        ...supportingActors.map((supporting) => ({
          kind: 'dialogue' as const,
          phase: 'current_scene' as const,
          speakerId: supporting.actor.characterId,
          addressedCharacterIds: [request.actor.characterId],
          text: `${supporting.actor.displayName}当面回应。`,
        })),
      ],
      supportingActorUpdates: supportingActors.map((supporting) =>
        neutralSupportingUpdate(request, supporting.actor.characterId),
      ),
    });

    expect(assertAiWorldEvolutionResponseMatchesRequest(request, response)).toBe(response);
    expect(response.supportingActorUpdates).toHaveLength(3);
  });

  it('still rejects dialogue from a character who is not present or explicitly encountered', () => {
    const request = requestForZhangFei();
    const response = continuityResponse(request, {
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [],
          text: '此事还需从长计议。',
        },
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: 'xu-shu',
          addressedCharacterIds: [request.actor.characterId],
          text: '我虽不在此处，却忽然开口。',
        },
      ],
    });

    expect(() => assertAiWorldEvolutionResponseMatchesRequest(request, response)).toThrow(
      /not an approved scene actor/i,
    );
  });
});
