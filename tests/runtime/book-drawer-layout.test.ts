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
      /\.journal-drawer\s*\{[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
  });
});
