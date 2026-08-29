import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('game book edge and folio polish', () => {
  it('keeps folios at the physical page foot after every theme layer', () => {
    const main = source('apps/game-web/src/main.tsx');
    const material = source('apps/game-web/src/styles/book-material-polish.css');

    expect(main).toMatch(
      /import '\.\/styles\/v3-responsive\.css';\s*import '\.\/styles\/book-material-polish\.css';/,
    );
    expect(material).toMatch(
      /\.page-turner\s*>\s*\.page-folio\s*{[^}]*position:\s*absolute;[^}]*bottom:\s*clamp\(/s,
    );
    expect(material).toMatch(/\.page-folio--single\s*{[^}]*left:\s*50%;/s);
  });

  it('uses sparse leather reflections and explicitly broken ink edge strokes', () => {
    const material = source('apps/game-web/src/styles/book-material-polish.css');
    const cover = material.match(/\.book-stage::before\s*{([^}]*)\}/s)?.[1] ?? '';

    expect(cover).toContain('rgb(255 255 255 / 22%)');
    expect(cover).toContain('background-blend-mode:');
    expect(material).toContain('--book-edge-ink-horizontal:');
    expect(material).toContain('--book-edge-ink-vertical:');
    expect(material).not.toContain('stroke-dasharray');
    expect(material).toMatch(
      /\.book-decorations::before\s*{[^}]*var\(--book-edge-ink-horizontal\)[^}]*var\(--book-edge-ink-vertical\)/s,
    );
  });
});
