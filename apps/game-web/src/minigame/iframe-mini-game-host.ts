import {
  parseMiniGameLaunchRequest,
  type MiniGamePort,
  type MiniGameResult,
} from '@longzhong/contracts';
import type { MiniGameLaunchRequest } from '@longzhong/contracts';

import { ABORT_MESSAGE_KIND, IframeMiniGamePending } from './iframe-mini-game-pending';

export interface IframeMiniGameHostOptions {
  readonly target: Window;
  readonly container: HTMLElement;
  readonly url: string;
  readonly allowedOrigin: string;
  readonly restoreFocus?: HTMLElement;
  readonly onExitRequested?: () => void;
}

/**
 * Runs an already-built mini-game in a sandboxed iframe. The only cross-boundary data is the
 * versioned launch request/result; no WorldState, AI port or save port is exposed to the frame.
 */
export class IframeMiniGameHost implements MiniGamePort {
  private activeRunId: string | null = null;
  private activePort: MessagePort | null = null;
  private activeCancel: (() => void) | null = null;

  constructor(private readonly options: IframeMiniGameHostOptions) {}

  async launch(requestInput: MiniGameLaunchRequest, signal?: AbortSignal): Promise<MiniGameResult> {
    const request = parseMiniGameLaunchRequest(requestInput);
    this.assertLaunchAllowed(request.runId);
    const { stage, frame } = this.createStage();
    const channel = new MessageChannel();
    this.activeRunId = request.runId;
    this.activePort = channel.port1;
    this.options.container.replaceChildren(stage);
    const pending = new IframeMiniGamePending({
      target: this.options.target,
      frame,
      channel,
      request,
      allowedOrigin: this.options.allowedOrigin,
      onSettled: () => {
        this.options.container.replaceChildren();
        this.options.target.setTimeout(() => this.options.restoreFocus?.focus(), 0);
        this.clearActive(request.runId);
      },
    });
    this.activeCancel = () => pending.cancel();
    pending.start(signal);
    return pending.promise;
  }

  stop(): void {
    const port = this.activePort;
    const runId = this.activeRunId;
    port?.postMessage({
      kind: ABORT_MESSAGE_KIND,
      protocolVersion: 1,
      runId,
    });
    this.activeCancel?.();
    this.clearActive(runId);
  }

  private assertLaunchAllowed(runId: string): void {
    if (this.activeRunId !== null) throw new Error('Another mini-game is already running');
    if (
      new URL(this.options.url, this.options.target.location.href).origin !==
      this.options.allowedOrigin
    ) {
      throw new TypeError('Mini-game URL origin is not allowed');
    }
    if (runId.length === 0) throw new TypeError('Mini-game runId is empty');
  }

  private createStage(): { readonly stage: HTMLDivElement; readonly frame: HTMLIFrameElement } {
    const stage = this.options.target.document.createElement('div');
    stage.className = 'campaign-minigame-stage';
    stage.setAttribute('role', 'dialog');
    stage.setAttribute('aria-modal', 'true');
    stage.setAttribute('aria-label', '局部战局');

    const exit = this.options.target.document.createElement('button');
    exit.className = 'secondary-button campaign-minigame-stage__exit';
    exit.type = 'button';
    exit.textContent = '退出局部战局';
    exit.addEventListener('click', () => this.showExitConfirmation(stage, exit));

    const frame = this.options.target.document.createElement('iframe');
    frame.className = 'campaign-minigame-frame';
    frame.title = '局部战局小游戏';
    frame.tabIndex = 0;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.src = this.options.url;
    stage.append(frame, exit);
    return { stage, frame };
  }

  private showExitConfirmation(stage: HTMLDivElement, exit: HTMLButtonElement): void {
    if (stage.querySelector('.campaign-minigame-stage__confirm') !== null) return;
    exit.disabled = true;
    const confirmation = this.options.target.document.createElement('div');
    confirmation.className = 'campaign-minigame-stage__confirm';
    confirmation.setAttribute('role', 'alertdialog');
    confirmation.setAttribute('aria-modal', 'true');
    confirmation.setAttribute('aria-label', '放弃战斗确认');

    const message = this.options.target.document.createElement('p');
    message.textContent = '放弃战斗将按失败结算并扣除对应的亲历指标，之后仍可继续主游戏。';
    const actions = this.options.target.document.createElement('div');
    actions.className = 'campaign-minigame-stage__confirm-actions';
    const continueButton = this.options.target.document.createElement('button');
    continueButton.className = 'secondary-button';
    continueButton.type = 'button';
    continueButton.textContent = '继续战斗';
    continueButton.addEventListener('click', () => {
      confirmation.remove();
      exit.disabled = false;
      this.options.target.setTimeout(
        () => stage.querySelector<HTMLIFrameElement>('iframe')?.focus(),
        0,
      );
    });
    const abandonButton = this.options.target.document.createElement('button');
    abandonButton.className = 'danger-button';
    abandonButton.type = 'button';
    abandonButton.textContent = '放弃战斗';
    abandonButton.addEventListener('click', () => {
      confirmation.remove();
      this.options.onExitRequested?.();
    });
    actions.append(continueButton, abandonButton);
    confirmation.append(message, actions);
    stage.append(confirmation);
    continueButton.focus();
  }

  private clearActive(runId: string | null): void {
    if (runId === null || this.activeRunId !== runId) return;
    this.activeRunId = null;
    this.activePort = null;
    this.activeCancel = null;
  }
}
