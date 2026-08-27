import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { AI_SCENE_ARBITRATION_CONTRACT_VERSION } from '../../packages/contracts/src/index';
import {
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  recordCampaignPlayerInput,
} from '../../packages/game-domain/src/index';

function providerResponse(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function actionRequest() {
  const recorded = recordCampaignPlayerInput(
    createCampaignWorldInitialState(),
    'command.deepseek.player-action-result',
    '核验',
    'player_action',
  );
  const arbitration = buildCampaignSceneArbitrationRequest(
    recorded,
    'request.deepseek.player-action-result.arbitration',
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
  return buildCampaignWorldEvolutionRequest(
    arbitrated,
    'request.deepseek.player-action-result.world',
    'xu-shu',
    '核验',
  );
}

function actionProposal(actionTag: string, emotionalState: string) {
  return {
    actionTag,
    scene: {
      playerActionResult: {
        status: 'partial',
        result: [
          {
            stageDirection: {
              depictedCharacterIds: ['player'],
              text: '你从阵前当前可见的位置开始逐项核对旗号、营门与车辙。',
            },
          },
          {
            characterDialogue: {
              speakerId: 'xu-shu',
              addressedCharacterIds: ['player'],
              text: '先记下亲眼所见，不必急着下结论。',
            },
          },
        ],
      },
    },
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
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
  };
}

describe('DeepSeek explicit player action result', () => {
  it('renders the action result before any character reaction', async () => {
    const request = actionRequest();
    const action = request.allowedActions[0]!;
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      void input;
      void init;
      return providerResponse(actionProposal(action.actionTag, request.actor.emotionalState));
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      actionTag: action.actionTag,
      beats: [
        expect.objectContaining({ kind: 'stage_direction', phase: 'action_result' }),
        expect.objectContaining({ kind: 'dialogue', speakerId: 'xu-shu' }),
      ],
    });
    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('本轮不是回答一句话');
    expect(body).toContain('必须使用playerActionResult');
    expect(body).toContain('playerActionResult.result全部属于亲卫行动结果');
    expect(body).toContain('不得让人物反问亲卫');
    expect(body).toContain('暂定信念');
    expect(body).toContain('待核事项');
    expect(body).toContain('下一步核验意图');
    expect(body).toContain('失败、拒绝或受阻不等于没有人物后果');
    expect(body).toContain('重大影响');
    expect(body).toContain('重复或延续');
    expect(body).toContain('不能重演上一次');
    expect(body).toContain('overreach');
    expect(body).toContain('deception');
    expect(body).toContain('kept_promise');
    expect(body).toContain('accurate_report');
    expect(body).toContain('repair');
    expect(body).toContain('不等于职责完成或历史结算');
    expect(body).toContain('不得写入知识或承诺');
    expect(body).toContain('名单外人物也不能以远处戒备、投来视线或出手阻拦的方式参与结果');
  });
});
