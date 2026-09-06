import {
  MINIGAME_HOST_PROTOCOL_VERSION,
  parseMiniGameHostEvent,
  type MiniGameLaunchRequest,
  type MiniGameResult,
} from '@longzhong/contracts';

export const HOST_MESSAGE_KIND = 'longzhong:minigame:launch' as const;
export const ABORT_MESSAGE_KIND = 'longzhong:minigame:abort' as const;
export const HOST_READY_TIMEOUT_MS = 15_000;
export const HOST_COMPLETION_TIMEOUT_MS = 45 * 60_000;

export function miniGameAbortError(): DOMException {
  return new DOMException('Mini-game launch was aborted', 'AbortError');
}

export interface IframeMiniGamePendingOptions {
  readonly target: Window;
  readonly frame: HTMLIFrameElement;
  readonly channel: MessageChannel;
  readonly request: MiniGameLaunchRequest;
  readonly allowedOrigin: string;
  readonly onSettled: () => void;
}

export class IframeMiniGamePending {
  readonly promise: Promise<MiniGameResult>;
  private settled = false;
  private ready = false;
  private timer = 0;
  private signal: AbortSignal | null = null;
  private resolvePromise!: (result: MiniGameResult) => void;
  private rejectPromise!: (error: unknown) => void;

  constructor(private readonly options: IframeMiniGamePendingOptions) {
    this.promise = new Promise<MiniGameResult>((resolve, reject) => {
      this.resolvePromise = resolve;
      this.rejectPromise = reject;
    });
  }

  start(signal?: AbortSignal): void {
    const { channel, frame } = this.options;
    channel.port1.addEventListener('message', this.onMessage);
    channel.port1.start();
    this.signal = signal ?? null;
    frame.addEventListener('load', this.onLoad, { once: true });
    signal?.addEventListener('abort', this.onAbort, { once: true });
    this.scheduleTimeout(
      HOST_READY_TIMEOUT_MS,
      'Mini-game host timed out while loading the bridge',
    );
  }

  cancel(error: unknown = miniGameAbortError()): void {
    this.fail(error);
  }

  private readonly onMessage = (message: MessageEvent<unknown>): void => {
    let event;
    try {
      event = parseMiniGameHostEvent(message.data);
    } catch {
      this.fail(new TypeError('Mini-game host sent an invalid event'));
      return;
    }
    if (event.runId !== this.options.request.runId) {
      this.fail(new TypeError('Mini-game host event runId does not match the active run'));
      return;
    }
    if (event.type === 'ready') {
      if (this.ready) return;
      this.ready = true;
      this.scheduleCompletionTimeout();
      return;
    }
    if (event.type === 'runtime_error') {
      this.fail(new Error(`Mini-game runtime error: ${event.errorCode}`));
      return;
    }
    if (event.result.runId !== this.options.request.runId) {
      this.fail(new TypeError('Mini-game result runId does not match the active run'));
      return;
    }
    this.finish(event.result);
  };

  private readonly onLoad = (): void => {
    const { frame, channel, request, allowedOrigin } = this.options;
    frame.contentWindow?.postMessage(
      {
        kind: HOST_MESSAGE_KIND,
        protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
        request,
        port: channel.port2,
      },
      allowedOrigin,
      [channel.port2],
    );
    frame.focus();
  };

  private readonly onAbort = (): void => {
    this.options.channel.port1.postMessage({
      kind: ABORT_MESSAGE_KIND,
      protocolVersion: MINIGAME_HOST_PROTOCOL_VERSION,
      runId: this.options.request.runId,
    });
    this.fail(miniGameAbortError());
  };

  private finish(result: MiniGameResult): void {
    if (this.settled) return;
    this.settled = true;
    this.cleanup();
    this.resolvePromise(result);
  }

  private scheduleCompletionTimeout(): void {
    this.scheduleTimeout(
      HOST_COMPLETION_TIMEOUT_MS,
      'Mini-game host timed out waiting for the player to finish',
    );
  }

  private scheduleTimeout(milliseconds: number, message: string): void {
    this.options.target.clearTimeout(this.timer);
    this.timer = this.options.target.setTimeout(() => this.fail(new Error(message)), milliseconds);
  }

  private fail(error: unknown): void {
    if (this.settled) return;
    this.settled = true;
    this.cleanup();
    this.rejectPromise(error);
  }

  private cleanup(): void {
    const { target, frame, channel } = this.options;
    target.clearTimeout(this.timer);
    this.signal?.removeEventListener('abort', this.onAbort);
    this.signal = null;
    channel.port1.removeEventListener('message', this.onMessage);
    frame.removeEventListener('load', this.onLoad);
    channel.port1.close();
    channel.port2.close();
    frame.remove();
    this.options.onSettled();
  }
}
