import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  buildAct3WorldEvolutionRequest,
  buildCampaignWorldEvolutionRequest,
  createAct3WorldInitialState,
  createCampaignWorldInitialState,
  nextCampaignOpenSceneActor,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function provider(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });
}

function proposal(
  actionTag: string,
  emotionalState: string,
  scene: Record<string, unknown>,
  fields: Record<string, unknown> = {},
) {
  return {
    actionTag,
    scene,
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 0,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
    ...fields,
  };
}

function invitationCase(suffix: string) {
  const state = createCampaignWorldInitialState();
  const request = buildCampaignWorldEvolutionRequest(
    state,
    `request.deepseek.world.${suffix}`,
    nextCampaignOpenSceneActor(state)!,
  );
  const action = request.allowedActions.find(
    (candidate) => candidate.actionTag === CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
  )!;
  const scene = (status: string) => ({
    sceneResponse: {
      status,
      screenplay: [
        {
          characterDialogue: {
            speakerId: request.actor.characterId,
            addressedCharacterIds: ['player'],
            text: '亲卫，你可愿替我核验一处阵门？',
          },
        },
      ],
    },
  });
  return { request, action, scene };
}

describe('DeepSeek player invitation contract', () => {
  it('normalizes the real open scene response without inventing an NPC obligation', async () => {
    const { request, action, scene } = invitationCase('player-invitation');
    const fetcher = vi.fn(async () =>
      response(
        proposal(action.actionTag, request.actor.emotionalState, scene('open'), {
          playerResponseExpectation: 'requested',
        }),
      ),
    );

    await expect(
      provider(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      actionTag: CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
      resolution: { kind: 'scene_response', status: 'success' },
      responseRequiredFromCharacterIds: [],
      playerResponseExpectation: 'requested',
      interactionObligationKind: null,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('uses the invitation action empty handoff over a model-created player followup', async () => {
    const { request, action, scene } = invitationCase('player-invitation-extra-handoff');
    const fetcher = vi.fn(async () =>
      response(
        proposal(action.actionTag, request.actor.emotionalState, scene('success'), {
          responseRequiredFromCharacterIds: ['player'],
          playerResponseExpectation: 'requested',
          interactionObligationKind: 'requested_response',
        }),
      ),
    );

    await expect(
      provider(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      responseRequiredFromCharacterIds: [],
      playerResponseExpectation: 'requested',
      interactionObligationKind: null,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does not reinterpret open as a successful world action result', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.world.open-action-result',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) =>
        candidate.allowedLocationIds.length === 0 && candidate.presentation === 'stage_direction',
    )!;
    const invalid = proposal(action.actionTag, request.actor.emotionalState, {
      worldActionResult: {
        status: 'open',
        before: [],
        result: [
          {
            stageDirection: {
              depictedCharacterIds: ['liu-bei'],
              text: '刘备仍在核对随行准备。',
            },
          },
        ],
      },
    });
    const fetcher = vi.fn(async () => response(invalid));

    await expect(
      provider(fetcher).evolveWorld(request, new AbortController().signal),
    ).rejects.toMatchObject({
      kind: 'invalid_response',
      diagnostic: {
        finalIssue: expect.stringContaining('worldActionResult.status must be one of'),
      },
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
