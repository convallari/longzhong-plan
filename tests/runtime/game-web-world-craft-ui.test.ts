import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('full-book handmade surface contract', () => {
  it('uses one material grammar across every player-visible book surface', () => {
    const app = source('apps/game-web/src/app.tsx');
    const records = source('apps/game-web/src/components/world-save-records.tsx');
    const system = source('apps/game-web/src/components/system-drawer.tsx');
    const media = source('apps/game-web/src/components/campaign-media-page.tsx');
    const recap = source('apps/game-web/src/components/campaign-recap-page.tsx');
    const overlay = source('apps/game-web/src/components/overlay.tsx');
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(tokens).toContain('--paper-role-archive:');
    expect(tokens).toContain('--paper-role-player:');
    expect(tokens).toContain('--paper-role-system:');
    expect(tokens).toContain('--space-page-breath:');
    expect(app).toContain('centered-spread--loading');
    expect(app).toContain('centered-spread--blocked');
    expect(records).toContain('slot-card__index');
    expect(records).toContain('className="empty-state"');
    expect(media).toContain('act-transition-section__mark');
    expect(recap).toContain('recap-detail-card--${tone}');
    expect(recap).toContain('recap-status-seal');
    expect(overlay).toContain('overlay-heading__kicker');
    expect(system).toContain('system-ledger-section');
    expect(theme).toContain('.slot-card__index');
    expect(theme).toContain('.act-transition-section__mark');
    expect(theme).toContain('.recap-status-seal');
    expect(theme).toContain('.system-ledger-section');
  });

  it('gives typography, borders, empty space, and supplied art deliberate roles', () => {
    const components = source('apps/game-web/src/styles/components.css');
    const visual = source('apps/game-web/src/components/campaign-scene-visual.tsx');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');

    expect(components).toMatch(/\.original-text-entry__body\s*\{[^}]*max-width:\s*38em;/s);
    expect(components).toMatch(/\.character-journal-card__image\s*\{[^}]*object-fit:\s*contain;/s);
    expect(components).toMatch(
      /\.scene-visual-placeholder\.scene-visual-figure--wide-10-3\s*\{[^}]*min-height:\s*clamp\(160px,\s*20vh,\s*240px\);/s,
    );
    expect(visual).toContain('scene-visual-placeholder__label');
    expect(theme).toContain('.empty-state::before');
    expect(theme).toContain('.recap-detail-card--carry');
    expect(theme).toContain('.overlay-panel--modal::before');
    expect(theme).toContain('.page-folio::before');
    expect(responsive).toMatch(
      /\.character-journal-card__portrait\s*\{[^}]*min-height:\s*min\(48vh,\s*360px\);/s,
    );
    expect(responsive).toMatch(
      /\.character-journal-card\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(responsive).toMatch(
      /\.scene-visual-placeholder\.scene-visual-figure--wide-10-3\s*\{[^}]*height:\s*auto;[^}]*min-height:\s*clamp\(180px,\s*34vh,\s*320px\);/s,
    );
  });
});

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
    expect(theme).toMatch(/\.scene-lines--player-input::before[\s\S]*clip-path:\s*polygon\(/s);
    expect(theme).toContain('var(--paper-role-player)');
    expect(theme).toMatch(/\.scene-lines--player-input \.scene-line\s*\{[^}]*display:\s*grid;/s);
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

  it('renders submitted player words as compact paper slips rather than functional cards', () => {
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(theme).toMatch(
      /\.scene-lines--player-input\s*\{[^}]*inline-size:\s*fit-content;[^}]*max-inline-size:\s*min\(94%,\s*42rem\);/s,
    );
    expect(theme).toMatch(
      /\.scene-lines--player-input\s*\{[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s,
    );
    expect(theme).toContain('.scene-lines--player-input::before');
    expect(theme).toMatch(
      /\.scene-lines--player-input \.scene-line\s*\{[^}]*display:\s*grid;[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*border-radius:\s*0;[^}]*background:\s*transparent;/s,
    );
    expect(theme).toMatch(
      /\.scene-line strong\s*\{[^}]*width:\s*fit-content;[^}]*background:\s*linear-gradient\(\s*transparent 50%,\s*rgb\(243 185 66 \/ 36%\) 51% 92%,\s*transparent 93%\s*\);/s,
    );
    expect(theme).not.toContain('.scene-lines--player-input .scene-line strong');
  });
});

describe('handmade game-book control and state contract', () => {
  it('uses dyed cloth bookmarks, pressed seals, and hard-paper mode controls', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(tokens).toContain('--control-seal-face:');
    expect(tokens).toContain('--control-seal-edge:');
    expect(tokens).toContain('--control-paper-edge:');
    expect(tokens).toContain('--tab-binding-cloth:');
    expect(theme).toContain('--tab-rest-x: 6px;');
    expect(theme).toMatch(
      /\.book-tab-rail::before\s*\{[^}]*var\(--tab-binding-cloth\)[^}]*repeating-linear-gradient\(\s*135deg,/s,
    );
    expect(theme).toMatch(
      /\.primary-button\s*\{[^}]*var\(--control-seal-face\)[^}]*var\(--control-seal-edge\)/s,
    );
    expect(theme).not.toContain('radial-gradient(circle at 72% 14%');
    expect(theme).toContain(
      ".book-tab-rail:has(.book-tab[aria-pressed='true']) .book-tab:not([aria-pressed='true'])",
    );
    expect(components).toMatch(
      /\.input-mode-switch__button\[aria-pressed='true'\]\s*\{[^}]*var\(--control-paper-edge\)/s,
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

  it('keeps the current-scene papers integrated over the spread background', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(layout).toMatch(
      /\.scene-workbench\s*\{[^}]*--scene-paper-light:\s*rgb\(255 253 246 \/ 72%\);[^}]*--scene-paper-warm:\s*rgb\(248 237 215 \/ 60%\);/s,
    );
    expect(
      layout.match(
        /linear-gradient\(145deg,\s*var\(--scene-paper-light\),\s*var\(--scene-paper-warm\)\)/g,
      ),
    ).toHaveLength(2);
    expect(responsive).toContain(
      'linear-gradient(145deg, var(--scene-paper-light), var(--scene-paper-warm))',
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-visual-region,[^{]+\.scene-spread--visual-strategy-map \.scene-visual-region\s*\{[^}]*position:\s*absolute;[^}]*width:\s*100%;[^}]*height:\s*100%;/s,
    );
    expect(layout).toMatch(/\.scene-sidebar\s*\{[^}]*padding:\s*clamp\(12px,\s*1\.1vw,\s*18px\);/s);
    expect(theme).toMatch(
      /\.scene-sidebar\s*\{[^}]*linear-gradient\(180deg,\s*rgb\(244 185 72 \/ 9%\),\s*transparent 74%\);/s,
    );
    expect(theme).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-visual-region,[^{]+\.scene-spread--visual-portrait-2-3 \.scene-visual-region\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;/s,
    );
    expect(theme).not.toContain('rgb(197 151 95 / 34%)');
    expect(responsive).toMatch(
      /\.scene-spread--single-interaction \.scene-sidebar\s*\{[^}]*padding:\s*10px 12px;/s,
    );
  });
});
