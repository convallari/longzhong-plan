import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('book drawer layout', () => {
  it('keeps the journal full-book while restoring the other drawers to a narrower side page', () => {
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(components).toMatch(
      /\.overlay-panel--drawer:not\(:has\(\.journal-drawer\)\)\s*\{[^}]*width:\s*clamp\(720px,\s*62vw,\s*960px\);[^}]*justify-self:\s*end;/s,
    );
    expect(components).toMatch(
      /\.overlay-backdrop--drawer:not\(:has\(\.journal-drawer\)\)\s*\{[^}]*padding-right:\s*calc\(var\(--book-right-reserve\) \+ var\(--book-tab-active-inset\) \+ 4px\);/s,
    );
    expect(components).toMatch(/\.overlay-panel--drawer\s*\{[^}]*justify-self:\s*stretch;/s);
    expect(theme).toMatch(
      /\.overlay-panel--drawer:not\(:has\(\.journal-drawer\)\)\s*\{[^}]*border-right:\s*0;[^}]*border-radius:\s*28px 0 0 20px;/s,
    );
  });

  it('places the journal collection note beside the title and removes the redundant explanation', () => {
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    const components = source('apps/game-web/src/styles/components.css');

    expect(drawers).toContain('<p className="eyebrow">随亲历逐页收录</p>');
    expect(drawers).not.toContain('只展示已经见证的人、物与典故；后来之事不会提前揭开。');
    expect(components).toMatch(
      /\.journal-drawer__intro\s*\{[^}]*position:\s*absolute;[^}]*white-space:\s*nowrap;/s,
    );
    expect(components).toMatch(
      /\.journal-drawer\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);/s,
    );
  });

  it('keeps the narrow drawer visibly attached while restoring an open-spread gutter for the journal', () => {
    const theme = source('apps/game-web/src/styles/v3-theme.css');

    expect(theme).toMatch(
      /\.overlay-panel--drawer:not\(:has\(\.journal-drawer\)\)::before\s*\{[^}]*repeating-linear-gradient\([^}]*box-shadow:/s,
    );
    expect(theme).toMatch(
      /\.overlay-panel--drawer:has\(\.journal-drawer\)\s*\{[^}]*linear-gradient\(\s*90deg,[^}]*49\.7%[^}]*50\.3%/s,
    );
    expect(theme).toContain('.overlay-panel--drawer:has(.journal-drawer)::after');
  });

  it('uses a right-page category index without disturbing the spine or the selected entry spread', () => {
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const selectedIndexRule = components.match(
      /\.journal-entry-index__button\[aria-current='page'\]\s*\{([^}]*)\}/s,
    )?.[1];

    expect(components).toMatch(
      /\.journal-drawer\s*\{[^}]*--journal-section-rail:\s*clamp\(88px,\s*7vw,\s*106px\);[^}]*grid-template-columns:\s*clamp\(208px,\s*15vw,\s*248px\)\s+minmax\(0,\s*1fr\)\s+52px\s+minmax\(0,\s*calc\(50%\s*-\s*26px\s*-\s*var\(--journal-section-rail\)\)\)\s+var\(--journal-section-rail\);/s,
    );
    expect(components).toMatch(
      /\.journal-subtabs\s*\{[^}]*grid-column:\s*5;[^}]*grid-row:\s*1;[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*background:\s*var\(--hand-rule-vertical\)/s,
    );
    expect(components).toMatch(
      /\.journal-section\s*\{[^}]*display:\s*grid;[^}]*grid-column:\s*1\s*\/\s*5;[^}]*grid-template-columns:\s*subgrid;/s,
    );
    expect(components).toMatch(
      /\.journal-entry-browser\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*grid-template-columns:\s*subgrid;[^}]*background:\s*transparent;/s,
    );
    expect(components).toMatch(
      /\.journal-entry-view\s*\{[^}]*display:\s*grid;[^}]*grid-column:\s*2\s*\/\s*-1;[^}]*grid-template-columns:\s*subgrid;/s,
    );
    expect(components).toMatch(
      /\.character-journal-card,\s*\.codex-entry-card\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*grid-template-columns:\s*subgrid;/s,
    );
    expect(components).toMatch(/\.character-journal-card__portrait\s*\{[^}]*grid-column:\s*1;/s);
    expect(components).toMatch(/\.character-journal-card__body\s*\{[^}]*grid-column:\s*3;/s);
    expect(theme).toMatch(
      /\.character-journal-card,\s*\.codex-entry-card\s*\{[^}]*border-radius:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s,
    );
    expect(selectedIndexRule).toBeDefined();
    expect(selectedIndexRule).not.toContain('background: var(--action)');
    expect(components).toContain(".journal-entry-index__button[aria-current='page']::after");
  });
});

describe('journal desktop content balance', () => {
  it('transfers index width into the character portrait without squeezing its labels', () => {
    const components = source('apps/game-web/src/styles/components.css');

    expect(components).toMatch(
      /\.journal-entry-index\s*\{[^}]*padding:\s*clamp\(16px,\s*1\.4vw,\s*22px\)\s+clamp\(10px,\s*1vw,\s*14px\);/s,
    );
    expect(components).toMatch(
      /\.journal-entry-index__button\s*\{[^}]*padding:\s*9px\s+26px\s+9px\s+38px;/s,
    );
    expect(components).toMatch(
      /\.character-journal-card__portrait\s*\{[^}]*margin:\s*10px\s+6px\s+10px\s+10px;[^}]*padding:\s*clamp\(14px,\s*1\.5vw,\s*24px\);/s,
    );
    expect(components).toMatch(
      /\.character-journal-card__image\s*\{[^}]*max-width:\s*480px;[^}]*max-height:\s*min\(68vh,\s*720px\);/s,
    );
  });
});

describe('journal character presence status', () => {
  it('derives presence from the structured relationship and stamps only present people', () => {
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    const components = source('apps/game-web/src/styles/components.css');

    expect(drawers).toContain("readonly presence: 'present' | 'away' | null;");
    expect(drawers).toContain("presence: relationship.present ? 'present' : 'away'");
    expect(drawers).toContain('data-presence={item.presence ?? undefined}');
    expect(drawers).toContain('aria-label={journalIndexItemAriaLabel(item)}');
    expect(components).toMatch(
      /\.journal-entry-index__button\[data-presence='present'\]\s*\{[^}]*color:[^}]*background:/s,
    );
    expect(components).toMatch(
      /\.journal-entry-index__button\[data-presence='away'\]\s*\{[^}]*color:[^}]*background:/s,
    );
    expect(components).toMatch(
      /\.journal-entry-index__button\[data-presence='present'\]::before\s*\{[^}]*top:\s*32px;[^}]*left:\s*1px;[^}]*width:\s*36px;[^}]*height:\s*36px;[^}]*content:\s*'在场';[^}]*border:[^}]*writing-mode:\s*vertical-rl;/s,
    );
    expect(components).not.toContain('.journal-entry-index__button[data-presence]::before');
    expect(components).not.toContain(".journal-entry-index__button[data-presence='away']::before");
  });
});

describe('journal category bookmark alignment', () => {
  it('centers the desktop category stack on the outer journal bookmark', () => {
    const components = source('apps/game-web/src/styles/components.css');

    expect(components).toMatch(
      /\.journal-subtabs\s*\{[^}]*margin-top:\s*clamp\(108px,\s*calc\(10\.6vh\s*\+\s*min\(5vw,\s*88px\)\),\s*258px\);/s,
    );
  });
});

describe('book drawer single-leaf layout', () => {
  it('returns the category index to a clean top row on a single leaf', () => {
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');

    expect(responsive).toMatch(
      /\.journal-drawer\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(responsive).toMatch(/\.journal-drawer__intro\s*\{[^}]*display:\s*none;/s);
    expect(responsive).toMatch(
      /\.journal-subtabs\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*1;[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s,
    );
    expect(responsive).toMatch(
      /\.journal-section\s*\{[^}]*display:\s*block;[^}]*grid-column:\s*1;[^}]*grid-row:\s*2;/s,
    );
    expect(responsive).toMatch(
      /\.journal-entry-view\s*\{[^}]*display:\s*block;[^}]*grid-column:\s*2;/s,
    );
    expect(responsive).toMatch(
      /\.codex-entry-card > section:first-of-type,\s*\.codex-entry-card > section:nth-of-type\(2\)\s*\{[^}]*grid-row:\s*auto;/s,
    );
    expect(responsive).toMatch(
      /\.codex-entry-card\s*\{[^}]*grid-template-rows:\s*none;[^}]*align-content:\s*start;/s,
    );
  });
});
