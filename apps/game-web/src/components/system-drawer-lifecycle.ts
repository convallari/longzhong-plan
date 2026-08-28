export type SystemDrawerPauseState = 'not-applicable' | 'pausing' | 'paused' | 'failed';

export interface SystemDrawerLifecycleSession {
  readonly getSystemLifecycleSnapshot: () => {
    readonly phase: 'booting' | 'blocked' | 'directory' | 'playing';
    readonly hasWorld: boolean;
    readonly paused: boolean;
  };
  readonly pause: () => Promise<boolean>;
  readonly resume: () => Promise<boolean>;
  readonly refreshSlots: () => Promise<boolean>;
}

export class SystemDrawerLifecycle {
  private transition = 0;
  private ownsPause = false;

  async open(
    session: SystemDrawerLifecycleSession,
    updateState: (state: SystemDrawerPauseState) => void,
  ): Promise<void> {
    const transition = ++this.transition;
    const snapshot = session.getSystemLifecycleSnapshot();
    this.ownsPause = false;

    if (snapshot.phase !== 'playing' || !snapshot.hasWorld) {
      updateState('not-applicable');
      await session.refreshSlots();
      return;
    }
    if (snapshot.paused) {
      updateState('paused');
      await session.refreshSlots();
      return;
    }

    updateState('pausing');
    const paused = await session.pause();
    if (transition !== this.transition) {
      if (paused) await session.resume();
      return;
    }
    this.ownsPause = paused;
    await session.refreshSlots();
    updateState(paused ? 'paused' : 'failed');
  }

  async close(session: SystemDrawerLifecycleSession, resume = true): Promise<void> {
    this.transition += 1;
    const shouldResume = resume && this.ownsPause;
    this.ownsPause = false;
    if (shouldResume) await session.resume();
  }
}
