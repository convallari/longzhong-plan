import { describe, expect, it } from 'vitest';

import {
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { AiGatewayRequestError } from '../../apps/game-web/src/ai/http-world-ai-port';
import { CampaignEvidenceRequestError } from '../../apps/game-web/src/ai/http-campaign-action-evidence-port';
import { safeWorldErrorMessage } from '../../apps/game-web/src/world-error-message';
import { pauseStep } from '../../apps/game-web/src/components/world-scene-page';
import type { CampaignWorldRuntimeView } from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi, testSession } from './support/game-web-world-session-support';

class GatewayFailureWorldAi extends AcceptingWorldAi {
  private playerRequestSeen = false;

  constructor(private readonly gatewayError: AiGatewayRequestError) {
    super();
  }

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.playerInput === undefined && !this.playerRequestSeen) {
      return super.evolveWorld(request);
    }
    this.playerRequestSeen = true;
    return Promise.reject(this.gatewayError);
  }
}

describe('Act3WorldSessionModel player-facing gateway errors', () => {
  it.each([
    [new AiGatewayRequestError(503, 'provider_rate_limited'), '当前请求较多；请稍等片刻再重试。'],
    [
      new AiGatewayRequestError(502, 'provider_access_denied'),
      '现场回应服务还没有正确连接；请检查服务配置后再试。',
    ],
    [
      new AiGatewayRequestError(502, 'invalid_provider_response'),
      '这次人物回应没有通过现场一致性检查，剧情保持在上一刻。',
    ],
  ])('gives a specific recovery reason for %s', async (gatewayError, expected) => {
    const { session } = testSession(new GatewayFailureWorldAi(gatewayError));
    await session.boot();
    await session.startNew();

    expect(await session.submit('主公，我听候吩咐。')).toBe(false);

    expect(session.getSnapshot().message).toBe(expected);
  });

  it('does not describe an evidence-contract failure as a rejected character response', () => {
    expect(
      safeWorldErrorMessage(new CampaignEvidenceRequestError(502, 'invalid_provider_response')),
    ).toBe('人物回应已经保存，但本次职责记录没有通过来源检查；可以重新尝试这项记录。');
  });

  it('labels a pending evidence retry as a duty record instead of story continuation', () => {
    const view = {
      interactionStage: null,
      action: { pendingEvidenceInteractionId: 'interaction.campaign.current' },
    } as unknown as CampaignWorldRuntimeView;

    expect(pauseStep(view)).toBe('本次职责记录');
  });

  it('keeps the latest safe validation diagnostic outside the saved world', async () => {
    const diagnostic = {
      stage: 'contract_validation',
      repairAttempted: true,
      initialIssue: 'AI world action is not allowed',
      finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-24 items',
    } as const;
    const { session, worldSavePort } = testSession(
      new GatewayFailureWorldAi(
        new AiGatewayRequestError(502, 'invalid_provider_response', diagnostic),
      ),
    );
    await session.boot();
    await session.startNew();

    expect(await session.submit('主公，我听候吩咐。')).toBe(false);

    expect(session.getSnapshot().lastAiDiagnostic).toEqual(diagnostic);
    const slotId = (await worldSavePort.listSlots())[0]!;
    expect(JSON.stringify(await worldSavePort.read(slotId))).not.toContain('contract_validation');
  });
});
