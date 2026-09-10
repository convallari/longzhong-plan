import type { CampaignWorldRuntimeView } from '@longzhong/game-runtime';

import { createBrowserMiniGameRunId } from '../controller';
import type { GameWebResources } from '../bootstrap';
import type { CampaignAudioSettings, CampaignAudioCue } from '../audio';
import type { Act3WorldSessionSnapshot } from '../act3-world-session-types';
import { IframeMiniGameHost } from './iframe-mini-game-host';

interface CampaignMiniGameRunInput {
  readonly resources: GameWebResources;
  readonly view: CampaignWorldRuntimeView;
  readonly audioSettings: CampaignAudioSettings;
  readonly target: Window;
  readonly container: HTMLElement;
  readonly update: (change: Partial<Act3WorldSessionSnapshot>) => void;
  readonly snapshot: () => CampaignWorldRuntimeView;
  readonly sound: (cue: CampaignAudioCue) => void;
}

function createLaunchRequest(
  input: CampaignMiniGameRunInput,
  miniGame: NonNullable<CampaignWorldRuntimeView['miniGame']>,
) {
  const effectsVolume =
    input.audioSettings.enabled && !input.audioSettings.muted
      ? Math.round(input.audioSettings.effectsVolume * 100)
      : 0;
  return {
    protocolVersion: 1 as const,
    runId: createBrowserMiniGameRunId(),
    minigameId: miniGame.minigameId,
    scenarioId: miniGame.scenarioId,
    seed: `seed.game-web.${crypto.randomUUID()}`,
    difficultyPresetId: 'difficulty.standard',
    dutyId: input.view.duties[0]?.dutyId ?? null,
    locale: (input.target.navigator.language || 'zh-CN').slice(0, 16),
    accessibility: {
      reducedMotion: input.target.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      subtitles: true,
      // Background music is silent by default; keep gameplay feedback audible.
      musicVolume: 0,
      effectsVolume,
    },
  };
}

async function handleMiniGameFailure(
  input: CampaignMiniGameRunInput,
  controller: GameWebResources['worldController'],
  issuedRunId: string | null,
  abort: AbortController,
  playerAbandoned: boolean,
): Promise<void> {
  if (playerAbandoned && issuedRunId !== null) {
    try {
      const abandoned = await controller.abandonMiniGame!(issuedRunId);
      input.update({
        view: abandoned.view,
        busy: false,
        busyStage: null,
        message: '已放弃战斗；本局已按失败结算，扣分结果已记入幕记，现在可以继续主游戏。',
        lastAiDiagnostic: null,
      });
    } catch {
      input.update({
        view: input.snapshot(),
        busy: false,
        busyStage: null,
        message: '放弃战斗未能完成结算；主线暂未推进，请稍后重试。',
        lastAiDiagnostic: null,
      });
    }
    return;
  }
  if (issuedRunId !== null) {
    await controller.cancelMiniGame!(
      issuedRunId,
      abort.signal.aborted ? 'cancelled' : 'technical_failed',
    ).catch(() => undefined);
  }
  if (abort.signal.aborted) return;
  input.update({
    view: input.snapshot(),
    busy: false,
    busyStage: null,
    message: '局部战局暂时没有完成；主线进度和 AI 现场均未改变，可以稍后重试。',
    lastAiDiagnostic: null,
  });
}

export class CampaignMiniGameSession {
  private abort: AbortController | null = null;
  private host: IframeMiniGameHost | null = null;

  constructor(private readonly target: Window) {}

  stop(): void {
    this.abort?.abort();
    this.abort = null;
    this.host?.stop();
    this.host = null;
  }

  async run(input: CampaignMiniGameRunInput): Promise<boolean> {
    const miniGame = input.view.miniGame;
    const controller = input.resources.worldController;
    if (
      controller.launchMiniGame === undefined ||
      controller.commitMiniGameResult === undefined ||
      controller.cancelMiniGame === undefined ||
      controller.abandonMiniGame === undefined ||
      input.view.paused ||
      input.view.completed ||
      (miniGame?.status !== 'available' && miniGame?.status !== 'technical_failed')
    ) {
      return false;
    }
    const config = input.resources.config.miniGame;
    if (!config.enabled || config.url === undefined) {
      input.update({ message: '局部战局模块尚未配置；主线不受影响。' });
      return false;
    }

    const request = createLaunchRequest(input, miniGame);
    const abort = new AbortController();
    let playerAbandoned = false;
    const activeElement = this.target.document.activeElement;
    const host = new IframeMiniGameHost({
      target: this.target,
      container: input.container,
      url: config.url,
      allowedOrigin: config.allowedOrigin ?? new URL(config.url).origin,
      ...(activeElement instanceof HTMLElement ? { restoreFocus: activeElement } : {}),
      onExitRequested: () => {
        playerAbandoned = true;
        abort.abort();
      },
    });
    this.abort = abort;
    this.host = host;
    let issuedRunId: string | null = null;
    input.update({ busy: true, busyStage: 'minigame', message: null, lastAiDiagnostic: null });
    try {
      const issued = await controller.launchMiniGame(request);
      issuedRunId = issued.request.runId;
      input.update({ view: issued.view, busy: true, busyStage: 'minigame' });
      const result = await host.launch(issued.request, abort.signal);
      const committed = await controller.commitMiniGameResult(result);
      input.update({ view: committed.view, busy: false, busyStage: null, message: null });
      input.sound('recordCommitted');
      return true;
    } catch {
      await handleMiniGameFailure(input, controller, issuedRunId, abort, playerAbandoned);
      return false;
    } finally {
      if (this.abort === abort) this.abort = null;
      if (this.host === host) this.host = null;
    }
  }
}
