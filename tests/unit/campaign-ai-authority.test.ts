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

function interactionRequest() {
  const recorded = recordPlayerWorldInput(
    createCampaignWorldInitialState(),
    'command.campaign.ai.authority',
    '我已核过阵门，请军师判断。',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.campaign.ai.authority.arbitration',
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
    turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'authority_duty' }],
  });
  return {
    state,
    request: buildCampaignWorldEvolutionRequest(
      state,
      'request.campaign.ai.authority.response',
      'xu-shu',
      '我已核过阵门，请军师判断。',
    ),
  };
}

function proposal(request: AiWorldEvolutionRequest, overrides: Record<string, unknown> = {}) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: 'world-action.campaign.respond-to-player',
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '这条回报尚需与旗号记录相互印证，先不要作结论。',
      },
    ],
    responseRequiredFromCharacterIds: [],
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
    emotionalState: '审慎',
    destinationLocationId: null,
    completedActionTag: null,
    progressionAttractorId: null,
    nextDecisionInMs: 45_000,
    ...overrides,
  });
}

function repeatedSpeechProposal(request: AiWorldEvolutionRequest) {
  return proposal(request, {
    nextDecisionInMs: 86_400_000,
    beats: [
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['player'],
        text: '你先说亲眼所见，不必急下定论。',
      },
      { kind: 'stage_direction', phase: 'current_scene', text: '徐庶转向刘备，展开阵图。' },
      {
        kind: 'dialogue',
        phase: 'current_scene',
        speakerId: request.actor.characterId,
        addressedCharacterIds: ['liu-bei'],
        text: '主公，待两处旗号相互印证，再定接应次序。',
      },
    ],
  });
}

// The authority matrix intentionally keeps allowed and rejected structural effects together.
// eslint-disable-next-line max-lines-per-function
describe('campaign AI open-scene authority', () => {
  it('persists repeated speeches by the current actor and their combined audience', () => {
    const { state, request } = interactionRequest();
    const next = applyCampaignWorldProposal(state, request, repeatedSpeechProposal(request));

    expect(next.eventLog.at(-1)).toMatchObject({
      actorId: 'xu-shu',
      audienceCharacterIds: ['player', 'liu-bei'],
      beats: [expect.anything(), expect.anything(), expect.anything()],
    });
    expect(
      next.characterStates.find((character) => character.characterId === 'xu-shu')
        ?.nextDecisionAtMs,
    ).toBe(state.simulationTimeMs + 1_000 + 45_000);
  });

  it('never offers knowledge as a six-act AI effect and rejects a forged knowledge update', () => {
    const { state, request } = interactionRequest();
    expect(request.allowedEffects).not.toContain('knowledge');
    expect(request.continuityCreationIds.knowledgeId).toBeNull();

    const response = proposal(request, {
      knowledgeUpdates: [
        {
          knowledgeId: 'knowledge.xu-shu.2.1',
          factId: 'fact.act4.reader-only-longzhong-counsel',
          sourceKind: 'observed',
        },
      ],
    });
    expect(() => applyCampaignWorldProposal(state, request, response)).toThrow(
      /effect that was not allowed|campaign ai cannot create character knowledge/i,
    );
  });

  it.each([
    '军师已经判定情报提升，数值结算完毕。',
    '本次护送职责评为优秀，所有检查点均已完成。',
    '伏兵与火攻已经奏效，博望公开首胜就此成立。',
  ])(
    'treats result-like prose as display text without granting settlement authority: %s',
    (text) => {
      const { state, request } = interactionRequest();
      const response = proposal(request, {
        beats: [{ kind: 'stage_direction', phase: 'action_result', text }],
        actionTag: 'world-action.campaign.observe-current-scene',
      });

      const next = applyCampaignWorldProposal(state, request, response);
      expect(next.eventLog.at(-1)?.beats[0]?.text).toBe(text);
      expect(next.campaign).toEqual(state.campaign);
      expect(next.facts).toEqual(state.facts);
    },
  );

  it('rejects completion-based trust evidence and terminal continuity transitions', () => {
    const { state, request } = interactionRequest();
    const actor = state.characterStates.find((character) => character.characterId === 'xu-shu')!;
    const intention = actor.intentions[0]!;
    const response = proposal(request, {
      evidence: [{ kind: 'kept_promise', summary: '职责已可靠完成。' }],
      intentionUpdates: [{ targetId: intention.intentionId, status: 'fulfilled' }],
    });

    expect(() => applyCampaignWorldProposal(state, request, response)).toThrow(
      /completion-based trust evidence.*resolve continuity obligations/i,
    );
  });

  it('accepts a sourced, non-terminal character reaction without changing campaign settlement', () => {
    const { state, request } = interactionRequest();
    const before = state.campaign;
    const response = proposal(request, {
      beliefUpdates: [
        {
          beliefId: 'belief.xu-shu.player-report-needs-crosscheck',
          proposition: '亲卫的报告值得继续核验，但尚不足以形成结论。',
          confidence: 60,
          evidenceKind: 'supports',
        },
      ],
      evidence: [{ kind: 'considered_expression', summary: '亲卫说明了报告边界。' }],
    });

    const next = applyCampaignWorldProposal(state, request, response);
    expect(next.campaign).toEqual(before);
    expect(
      next.characterStates.find((character) => character.characterId === 'xu-shu')?.beliefs,
    ).toContainEqual(
      expect.objectContaining({ beliefId: 'belief.xu-shu.player-report-needs-crosscheck' }),
    );
  });
});
