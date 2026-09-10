import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('campaign mini-game host', () => {
  it('gives the desktop-only game a modal full-viewport stage with an explicit exit', () => {
    const host = source('apps/game-web/src/minigame/iframe-mini-game-host.ts');
    const styles = source('apps/game-web/src/styles/components.css');

    expect(host).toContain("stage.setAttribute('role', 'dialog')");
    expect(host).toContain("stage.setAttribute('aria-modal', 'true')");
    expect(host).toContain("exit.textContent = '退出局部战局'");
    expect(host).toContain('this.options.onExitRequested?.()');
    expect(host).toContain(
      'this.options.target.setTimeout(() => this.options.restoreFocus?.focus(), 0)',
    );
    expect(styles).toMatch(
      /\.campaign-minigame-entry__host:not\(:empty\)\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;/s,
    );
    expect(styles).toMatch(
      /\.campaign-minigame-frame\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*min-width:\s*960px;/s,
    );
    expect(styles).toContain('.campaign-minigame-stage__confirm');
  });

  it('separates iframe loading, bridge readiness, and a normal long play session', () => {
    const pending = source('apps/game-web/src/minigame/iframe-mini-game-pending.ts');
    const start = pending.match(/start\(signal\?: AbortSignal\): void \{(.*?)\n {2}\}/s)?.[1];

    expect(pending).toContain('HOST_READY_TIMEOUT_MS = 15_000');
    expect(pending).toContain('HOST_COMPLETION_TIMEOUT_MS = 45 * 60_000');
    expect(start).not.toContain('scheduleTimeout');
    expect(pending).toContain(
      "HOST_READY_TIMEOUT_MS,\n      'Mini-game host timed out while loading the bridge'",
    );
    expect(pending).toContain("if (event.type === 'ready')");
    expect(pending).toContain('this.scheduleCompletionTimeout()');
    expect(pending).not.toContain('HOST_TIMEOUT_MS = 180_000');
  });

  it('offers an explicit abandon choice and keeps technical faults retryable', () => {
    const session = source('apps/game-web/src/minigame/campaign-minigame-session.ts');
    const host = source('apps/game-web/src/minigame/iframe-mini-game-host.ts');

    expect(session).toContain('musicVolume: 0');
    expect(session).toContain('effectsVolume,');
    expect(host).toContain("continueButton.textContent = '继续战斗'");
    expect(host).toContain("abandonButton.textContent = '放弃战斗'");
    expect(session).toContain('let playerAbandoned = false');
    expect(session).toContain('controller.abandonMiniGame!(issuedRunId)');
    expect(session).toContain("abort.signal.aborted ? 'cancelled' : 'technical_failed'");
    expect(host).toContain('放弃战斗将按失败结算并扣除对应的亲历指标');
    expect(session).toContain('本局已按失败结算，扣分结果已记入幕记');
    expect(session).not.toContain('evolveWorld');
    expect(session).not.toContain('requestWorldTurn');
  });
});
