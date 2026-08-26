import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildCampaignSceneArbitrationRequest,
  createCampaignWorldInitialState,
  recordCampaignPlayerInput,
} from '../../packages/game-domain/src/index';

function providerResponse(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

describe('DeepSeek explicit player action arbitration', () => {
  it('removes the obsolete silent-action option and repairs to one visible result witness', async () => {
    const state = recordCampaignPlayerInput(
      createCampaignWorldInitialState(),
      'command.deepseek.action-arbitration',
      '我来',
      'player_action',
    );
    const request = buildCampaignSceneArbitrationRequest(
      state,
      'request.deepseek.action-arbitration',
    );
    const invalid = {
      speechAct: 'action',
      responseNeed: 'none',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: 'player_action_speaks_for_itself',
      turns: [],
    };
    const repaired = {
      speechAct: 'action',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary', reason: 'recent_exchange' }],
    };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(providerResponse(invalid))
      .mockResolvedValueOnce(providerResponse(repaired));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.arbitrateScene(request, new AbortController().signal),
    ).resolves.toMatchObject({
      speechAct: 'action',
      responseNeed: 'optional',
      silenceReason: null,
      turns: [{ actorId: 'xu-shu', role: 'primary' }],
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    const initialBody = String(fetcher.mock.calls[0]![1]!.body);
    const repairBody = String(fetcher.mock.calls[1]![1]!.body);
    expect(initialBody).toContain('player_action不得使用任何silenceReason');
    expect(initialBody).not.toContain('player_action_speaks_for_itself');
    expect(repairBody).toContain('至少选择一名primary来承载可见行动结果');
  });
});
