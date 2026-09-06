import { describe, expect, it } from 'vitest';

import {
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { AiGatewayRequestError } from '../../apps/game-web/src/ai/http-world-ai-port';
import { CampaignEvidenceRequestError } from '../../apps/game-web/src/ai/http-campaign-action-evidence-port';
import { safeWorldErrorMessage } from '../../apps/game-web/src/world-error-message';
import { WorldCommitRejectedError } from '../../apps/game-web/src/world-error-message';
import { worldBusyLabel } from '../../apps/game-web/src/world-session-copy';
import { pauseStep } from '../../apps/game-web/src/components/world-scene-page';
import { canRetrySceneFailure } from '../../apps/game-web/src/world-session-automatic-evolution';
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

describe('Act3WorldSessionModel player-facing gateway copy', () => {
  it('distinguishes the honest wait stages without inventing progress', () => {
    expect(worldBusyLabel('arbitrating')).toBe('正在确认谁会回应…');
    expect(worldBusyLabel('reacting')).toBe('人物正在回应你…');
    expect(worldBusyLabel('advancing')).toBe('眼前的现场正在展开…');
    expect(worldBusyLabel('autonomous')).toBe('在场人物正在处理眼前的事…');
  });

  it('keeps a bounded local commit reason while preserving the player-facing explanation', () => {
    const error = new WorldCommitRejectedError(
      new TypeError('Campaign scene authority violation: action is not allowed'),
    );

    expect(safeWorldErrorMessage(error)).toBe('这次回应试图做当前人物或当前现场不允许的事。');
    expect(error.diagnostic).toEqual({
      stage: 'local_commit',
      repairAttempted: false,
      initialIssue: 'Campaign scene authority violation: action is not allowed',
    });
  });

  it.each([
    [new AiGatewayRequestError(503, 'provider_rate_limited'), '当前请求较多；请稍等片刻再重试。'],
    [
      new AiGatewayRequestError(502, 'provider_unavailable'),
      '人物回应暂时没有送回来；现场已停在最后一个有效位置。稍后可以从这里再试。',
    ],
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

    expect(pauseStep(view)).toBe('这次职责记录');
  });
});

describe('Act3WorldSessionModel player-facing gateway recovery', () => {
  it.each(['ai_failure', 'invalid_proposal', 'invalid_arbitration'] as const)(
    'keeps %s visibly retryable without treating a player pause as a failure',
    (pauseReason) => {
      const view = {
        paused: true,
        pauseReason,
      } as unknown as CampaignWorldRuntimeView;

      expect(canRetrySceneFailure(view)).toBe(true);
    },
  );

  it('does not offer AI retry for an explicit player pause', () => {
    const view = {
      paused: true,
      pauseReason: 'player',
    } as unknown as CampaignWorldRuntimeView;

    expect(canRetrySceneFailure(view)).toBe(false);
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
