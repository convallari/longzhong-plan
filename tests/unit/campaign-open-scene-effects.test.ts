import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  applyCampaignWorldProposal,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

function openScene() {
  const recorded = recordPlayerWorldInput(
    createCampaignWorldInitialState(),
    'command.campaign.open-effects',
    '我愿说明并补救方才之事。',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.campaign.open-effects.arbitration',
  );
  const state = commitCampaignSceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'statement',
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
  });
  return {
    state,
    request: buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.open-effects.response',
      'xu-shu',
      '我愿说明并补救方才之事。',
    ),
  };
}

function response(request: AiWorldEvolutionRequest, effects: Record<string, unknown>) {
  const action =
    request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.campaign.respond-to-player',
    ) ?? request.allowedActions[0]!;
  const required = action.completion === 'required';
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: required ? 'world_action_result' : 'scene_response', status: 'success' },
    beats: [
      {
        kind: 'dialogue',
        phase: required ? 'action_result' : 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '我会依据眼前实际发生的事判断，不把人物关系冒充战役结算。',
      },
    ],
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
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
    ...effects,
  });
}

describe('campaign open-scene character effects', () => {
  it.each([
    ['kept_promise', 4],
    ['accurate_report', 3],
    ['repair', 2],
  ] as const)(
    'keeps %s relationship evidence separate from campaign settlement',
    (evidenceKind, expectedTrustIncrease) => {
      const { state, request } = openScene();
      const actor = state.characterStates.find((item) => item.characterId === 'xu-shu')!;
      const next = applyCampaignWorldProposal(
        state,
        request,
        response(request, {
          evidence: [{ kind: evidenceKind, summary: '人物只记录亲眼见到的关系证据。' }],
        }),
      );
      const updated = next.characterStates.find((item) => item.characterId === 'xu-shu')!;
      expect(updated.trustToPlayer).toBe(actor.trustToPlayer + expectedTrustIncrease);
      expect(updated.trustEvidence.at(-1)).toMatchObject({ kind: evidenceKind });
      expect({ campaign: next.campaign, facts: next.facts }).toEqual({
        campaign: state.campaign,
        facts: state.facts,
      });
    },
  );

  it('allows an open scene to resolve actor continuity without settling history', () => {
    const { state, request } = openScene();
    const actor = state.characterStates.find((item) => item.characterId === 'xu-shu')!;
    const intention = actor.intentions[0]!;
    const next = applyCampaignWorldProposal(
      state,
      request,
      response(request, {
        intentionUpdates: [{ targetId: intention.intentionId, status: 'fulfilled' }],
      }),
    );

    expect(
      next.characterStates
        .find((item) => item.characterId === 'xu-shu')
        ?.intentions.find((item) => item.intentionId === intention.intentionId),
    ).toMatchObject({ status: 'fulfilled' });
    expect({ campaign: next.campaign, facts: next.facts }).toEqual({
      campaign: state.campaign,
      facts: state.facts,
    });
  });
});
