import type { Act3WorldSessionSnapshot } from './act3-world-session-types';
import { canScheduleAutomaticEvolution } from './world-session-automatic-evolution';

const PLAYER_INTENT_INPUT_ATTRIBUTE = 'data-player-intent-input';

type CompositionDocument = Pick<Document, 'addEventListener' | 'removeEventListener'>;
type CompositionChange = (active: boolean) => void;

function playerIntentValue(target: EventTarget | null): string | null {
  if (target === null || typeof target !== 'object') return null;
  const candidate = target as {
    readonly getAttribute?: (name: string) => string | null;
    readonly value?: unknown;
  };
  if (
    typeof candidate.getAttribute !== 'function' ||
    candidate.getAttribute(PLAYER_INTENT_INPUT_ATTRIBUTE) === null
  ) {
    return null;
  }
  return typeof candidate.value === 'string' ? candidate.value : '';
}

export class PlayerCompositionActivity {
  private focused = false;
  private composing = false;
  private draftPresent = false;
  private published = false;

  constructor(
    private readonly document: CompositionDocument | null,
    private readonly onChange: CompositionChange,
  ) {
    this.document?.addEventListener('focusin', this.focusIn);
    this.document?.addEventListener('focusout', this.focusOut);
    this.document?.addEventListener('input', this.input);
    this.document?.addEventListener('compositionstart', this.compositionStart);
    this.document?.addEventListener('compositionend', this.compositionEnd);
  }

  private publish(): void {
    const active = this.focused || this.composing || this.draftPresent;
    if (active === this.published) return;
    this.published = active;
    this.onChange(active);
  }

  private readonly focusIn = (event: Event): void => {
    const value = playerIntentValue(event.target);
    if (value === null) return;
    this.focused = true;
    this.draftPresent = value.trim().length > 0;
    this.publish();
  };

  private readonly focusOut = (event: Event): void => {
    const value = playerIntentValue(event.target);
    if (value === null) return;
    this.focused = false;
    this.composing = false;
    this.draftPresent = value.trim().length > 0;
    this.publish();
  };

  private readonly input = (event: Event): void => {
    const value = playerIntentValue(event.target);
    if (value === null) return;
    this.draftPresent = value.trim().length > 0;
    this.publish();
  };

  private readonly compositionStart = (event: Event): void => {
    if (playerIntentValue(event.target) === null) return;
    this.focused = true;
    this.composing = true;
    this.publish();
  };

  private readonly compositionEnd = (event: Event): void => {
    const value = playerIntentValue(event.target);
    if (value === null) return;
    this.composing = false;
    this.draftPresent = value.trim().length > 0;
    this.publish();
  };

  reset(): void {
    this.focused = false;
    this.composing = false;
    this.draftPresent = false;
    this.publish();
  }

  close(): void {
    this.document?.removeEventListener('focusin', this.focusIn);
    this.document?.removeEventListener('focusout', this.focusOut);
    this.document?.removeEventListener('input', this.input);
    this.document?.removeEventListener('compositionstart', this.compositionStart);
    this.document?.removeEventListener('compositionend', this.compositionEnd);
  }
}

interface PlayerCompositionAutonomyState {
  readonly snapshot: Act3WorldSessionSnapshot;
  readonly resourcesReady: boolean;
  readonly worldLoaded: boolean;
  readonly miniGameEnabled: boolean;
}

export class PlayerCompositionAutonomy {
  private timer: number | null = null;
  private active = false;
  private readonly activity: PlayerCompositionActivity;

  constructor(
    private readonly target: Window,
    private readonly readState: () => PlayerCompositionAutonomyState,
    private readonly advance: (delayMs: number) => void,
    private readonly interrupt: () => void,
  ) {
    this.activity = new PlayerCompositionActivity(target.document ?? null, this.setActive);
    target.document?.addEventListener('visibilitychange', this.schedule);
  }

  readonly setActive = (active: boolean): void => {
    if (active) this.clearTimer();
    if (active === this.active) return;
    this.active = active;
    this.clearTimer();
    if (active) this.interrupt();
    else this.schedule();
  };

  readonly schedule = (): void => {
    const { snapshot, resourcesReady, worldLoaded, miniGameEnabled } = this.readState();
    const delay = snapshot.view?.action.automaticAdvanceDelayMs ?? null;
    const eligible = canScheduleAutomaticEvolution(
      snapshot,
      resourcesReady,
      worldLoaded,
      (this.target.document?.visibilityState ?? 'visible') === 'visible',
      this.active,
      miniGameEnabled,
    );
    if (!eligible || delay === null) {
      this.clearTimer();
      return;
    }
    if (this.timer !== null) return;
    this.timer = this.target.setTimeout(() => {
      this.timer = null;
      this.advance(delay);
    }, delay);
  };

  reset(): void {
    this.activity.reset();
    this.setActive(false);
  }

  clearTimer(): void {
    if (this.timer === null) return;
    this.target.clearTimeout(this.timer);
    this.timer = null;
  }

  close(): void {
    this.clearTimer();
    this.activity.close();
    this.active = false;
    this.target.document?.removeEventListener('visibilitychange', this.schedule);
  }
}
