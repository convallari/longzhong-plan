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
  const audioVolume =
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
      musicVolume: audioVolume,
      effectsVolume: audioVolume,
    },
  };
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
    let playerCancelled = false;
    const activeElement = this.target.document.activeElement;
    const host = new IframeMiniGameHost({
      target: this.target,
      container: input.container,
      url: config.url,
      allowedOrigin: config.allowedOrigin ?? new URL(config.url).origin,
      ...(activeElement instanceof HTMLElement ? { restoreFocus: activeElement } : {}),
      onExitRequested: () => {
        playerCancelled = true;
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
      if (issuedRunId !== null) {
        await controller
          .cancelMiniGame(issuedRunId, abort.signal.aborted ? 'cancelled' : 'technical_failed')
          .catch(() => undefined);
      }
      if (!abort.signal.aborted || playerCancelled) {
        input.update({
          view: input.snapshot(),
          busy: false,
          busyStage: null,
          message: playerCancelled
            ? '已退出局部战局，主线没有受到影响。'
            : '局部战局暂时没有完成；主线进度和 AI 现场均未改变，可以稍后重试。',
          lastAiDiagnostic: null,
        });
      }
      return false;
    } finally {
      if (this.abort === abort) this.abort = null;
      if (this.host === host) this.host = null;
    }
  }
}
