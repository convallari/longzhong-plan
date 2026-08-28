import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('handmade game-book craft contract', () => {
  it('amplifies the handmade interaction language without flattening every control', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(scene).toContain("event.actorId === 'player' ? 'scene-lines--player-input' : ''");
    expect(scene).toContain('className="primary-button composer-action"');
    expect(theme).toMatch(/\.primary-button\s*\{[^}]*min-height:\s*52px;[^}]*box-shadow:/s);
    expect(theme).toContain('.primary-button::after');
    expect(theme).toContain('.scene-lines--player-input');
    expect(theme).toContain('.centered-spread::before');
    expect(theme).toMatch(/\.centered-spread\s*>\s*h1\s*\{[^}]*width:\s*fit-content;/s);
    expect(components).toContain('.progress-mark::before');
    expect(components).toContain('.progress-mark::after');
    expect(components).toContain('@keyframes ink-note-wait');
    expect(layout).toMatch(
      /\.centered-spread\s*>\s*:\s*not\(\.book-decorations\)\s*\{[^}]*grid-column:\s*3;/s,
    );
    expect(responsive).toMatch(
      /\.centered-spread\s*>\s*:\s*not\(\.book-decorations\)\s*\{[^}]*grid-column:\s*1;/s,
    );
  });

  it('distinguishes paused, interrupted, recoverable failure, and completed notes', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(scene).toContain(
      "type SceneStatusTone = 'paused' | 'interrupted' | 'error' | 'success';",
    );
    expect(scene).toContain("if (view.completed) return 'success';");
    expect(scene).toContain("if (interrupted) return 'interrupted';");
    expect(scene).toContain("if (view.pauseReason === 'player') return 'paused';");
    expect(scene).toContain('status-message--${tone}');
    expect(components).toContain('.status-message--paused');
    expect(components).toContain('.status-message--interrupted');
    expect(components).toContain('.status-message--success');
    expect(theme).toContain('.status-message::before');
  });

  it('keeps restored heading focus visible as a hand-drawn ink contour', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.scene-heading \.scene-title:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--focus\);[^}]*outline-offset:\s*5px;/s,
    );
    expect(layout).not.toMatch(
      /\.scene-heading \.scene-title:focus-visible\s*\{[^}]*outline:\s*0;/s,
    );
  });
});
