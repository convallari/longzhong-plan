import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { AcceptingWorldAi, testSession } from './support/game-web-world-session-support';

class OpeningQuestionWorldAi extends AcceptingWorldAi {
  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.requests.push(request);
    return Promise.resolve(
      request.turnMode === 'story_advance' ? openingQuestion(request) : npcReply(request),
    );
  }
}

function baseResponse(request: AiWorldEvolutionRequest) {
  const action = request.allowedActions[0]!;
  const resolutionKind =
    action.kind === 'speak' && action.completion === 'open'
      ? ('scene_response' as const)
      : ('world_action_result' as const);
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: resolutionKind, status: 'success' as const },
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  };
}

function openingQuestion(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  const response = baseResponse(request);
  return {
    ...response,
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: [stableId.character('guan-yu'), stableId.character('zhang-fei')],
        text: '云长、翼德，你二人可愿随我同往隆中？',
      },
      {
        kind: 'stage_direction',
        phase: response.resolution.kind === 'scene_response' ? 'current_scene' : 'action_result',
        depictedCharacterIds: [
          stableId.character('liu-bei'),
          stableId.character('guan-yu'),
          stableId.character('zhang-fei'),
        ],
        text: '刘备看向关羽与张飞，等二人回答。',
      },
    ],
    responseRequiredFromCharacterIds: [
      stableId.character('guan-yu'),
      stableId.character('zhang-fei'),
    ],
    interactionObligationKind: 'decide',
    interactionObligationResolution: null,
  };
}

function npcReply(request: AiWorldEvolutionRequest): AiWorldEvolutionResponse {
  const supportingActor = request.supportingActors?.[0]?.actor;
  return {
    ...baseResponse(request),
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: [stableId.character('liu-bei')],
        text:
          request.actor.characterId === 'guan-yu'
            ? '兄长既已定意，关某自当随行。'
            : '哥哥要去，俺自然同去。',
      },
      {
        kind: 'stage_direction',
        phase: 'current_scene',
        depictedCharacterIds: [request.actor.characterId],
        text: `${request.actor.displayName}${supportingActor === undefined ? '' : `与${supportingActor.displayName}`}当面答复刘备。`,
      },
      ...(supportingActor === undefined
        ? []
        : [
            {
              kind: 'dialogue' as const,
              phase: 'current_scene' as const,
              speakerId: supportingActor.characterId,
              addressedCharacterIds: [stableId.character('liu-bei')],
              text: '哥哥要去，俺自然同去。',
            },
          ]),
    ],
    supportingActorUpdates:
      supportingActor === undefined
        ? []
        : [
            {
              actorId: supportingActor.characterId,
              interactionObligationResolution:
                request.supportingActors?.[0]?.interaction?.obligationId == null
                  ? null
                  : 'answered',
              evidence: [],
              beliefUpdates: [],
              knowledgeUpdates: [],
              intentionUpdates: [],
              commitmentUpdates: [],
              matterUpdates: [],
              relationshipAttitudeUpdate: null,
              emotionalState: supportingActor.emotionalState,
            },
          ],
    responseRequiredFromCharacterIds: [],
    interactionObligationKind: null,
    interactionObligationResolution: 'answered',
  };
}

describe('story actor followup scheduling', () => {
  it('finishes every declared in-scene reply in one bounded multi-character request', async () => {
    const ai = new OpeningQuestionWorldAi();
    const { session } = testSession(ai);
    const presentedActors: string[][] = [];
    let lastPresentedRevision = -1;
    session.subscribe(() => {
      const view = session.getSnapshot().view;
      if (view === null || view.revision === lastPresentedRevision) return;
      lastPresentedRevision = view.revision;
      presentedActors.push(view.events.map((event) => event.actorId));
    });
    await session.boot();

    expect(await session.startNew()).toBe(true);
    expect(session.getSnapshot().message).toBeNull();
    expect(ai.requests.map((request) => request.turnMode)).toEqual(['story_advance', 'npc_reply']);
    expect(ai.requests[0]?.followup).toMatchObject({
      eligibleCharacterIds: expect.arrayContaining(['guan-yu', 'zhang-fei']),
      maxNewResponses: 2,
    });
    expect(ai.requests[1]).toMatchObject({
      replyToEvent: { actorId: 'liu-bei' },
      requiredSceneSpeakerIds: ['guan-yu', 'zhang-fei'],
    });
    expect(
      ai.requests[1]?.supportingActors?.map((supporting) => supporting.actor.characterId),
    ).toContain('zhang-fei');
    expect(session.getSnapshot().view).toMatchObject({ interactionStage: null });
    expect(session.getSnapshot().view?.events.map((event) => event.actorId)).toEqual([
      'liu-bei',
      'guan-yu',
    ]);
    expect(session.getSnapshot().view?.events[0]).toMatchObject({
      beats: expect.arrayContaining([
        expect.objectContaining({ lineKind: 'dialogue', speakerName: '刘备' }),
      ]),
    });
    expect(session.getSnapshot().view?.events[1]).toMatchObject({
      beats: expect.arrayContaining([
        expect.objectContaining({ lineKind: 'dialogue', speakerName: '关羽' }),
        expect.objectContaining({ lineKind: 'dialogue', speakerName: '张飞' }),
      ]),
    });
    expect(presentedActors).toEqual([[], ['liu-bei'], ['liu-bei', 'guan-yu']]);
  });
});
