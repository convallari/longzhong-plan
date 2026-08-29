import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  SystemDrawerLifecycle,
  type SystemDrawerLifecycleSession,
  type SystemDrawerPauseState,
} from '../../apps/game-web/src/components/system-drawer-lifecycle';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

function lifecycleSession(paused = false): SystemDrawerLifecycleSession & {
  setPaused: (paused: boolean) => void;
} {
  let currentPaused = paused;
  return {
    getSystemLifecycleSnapshot: () => ({
      phase: 'playing',
      hasWorld: true,
      paused: currentPaused,
    }),
    pause: vi.fn(async () => {
      currentPaused = true;
      return true;
    }),
    resume: vi.fn(async () => {
      currentPaused = false;
      return true;
    }),
    refreshSlots: vi.fn(async () => true),
    setPaused: (next) => {
      currentPaused = next;
    },
  };
}

describe('system drawer lifecycle', () => {
  it('pauses an active world on open and resumes only the pause it owns', async () => {
    const lifecycle = new SystemDrawerLifecycle();
    const session = lifecycleSession();
    const states: SystemDrawerPauseState[] = [];

    await lifecycle.open(session, (state) => states.push(state));
    expect(session.pause).toHaveBeenCalledTimes(1);
    expect(session.refreshSlots).toHaveBeenCalledTimes(1);
    expect(states).toEqual(['pausing', 'paused']);

    await lifecycle.close(session);
    expect(session.resume).toHaveBeenCalledTimes(1);
  });

  it('does not resume a world that was already paused before system opened', async () => {
    const lifecycle = new SystemDrawerLifecycle();
    const session = lifecycleSession(true);

    await lifecycle.open(session, () => undefined);
    await lifecycle.close(session);

    expect(session.pause).not.toHaveBeenCalled();
    expect(session.resume).not.toHaveBeenCalled();
    expect(session.refreshSlots).toHaveBeenCalledTimes(1);
  });

  it('restores the world if system closes while its pause is still in flight', async () => {
    const lifecycle = new SystemDrawerLifecycle();
    let finishPause: ((paused: boolean) => void) | null = null;
    const baseSession = lifecycleSession();
    const session: SystemDrawerLifecycleSession = {
      ...baseSession,
      pause: vi.fn(
        () =>
          new Promise<boolean>((resolve) => {
            finishPause = resolve;
          }),
      ),
    };

    const opening = lifecycle.open(session, () => undefined);
    await Promise.resolve();
    await lifecycle.close(session);
    finishPause?.(true);
    await opening;

    expect(session.resume).toHaveBeenCalledTimes(1);
    expect(session.refreshSlots).not.toHaveBeenCalled();
  });

  it('keeps non-system drawers out of the pause lifecycle', () => {
    const app = source('apps/game-web/src/app.tsx');
    expect(app).toContain("if (tab === 'system')");
    expect(app).toContain('void systemLifecycle.open');
    expect(app).not.toMatch(/tab === 'original'[^\n]+pause\(/s);
    expect(app).not.toMatch(/tab === 'goals'[^\n]+pause\(/s);
    expect(app).not.toMatch(/tab === 'journal'[^\n]+pause\(/s);
    expect(app).not.toContain("current === null ? 'system' : null");
  });
});
