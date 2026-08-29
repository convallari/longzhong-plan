import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('opening home cover', () => {
  it('fills the paper with the opening art and keeps narrative and action above it', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const cover = source('apps/game-web/src/styles/home-cover.css');
    const entry = source('apps/game-web/src/main.tsx');

    expect(directory).toContain(
      'className="directory-cover-art campaign-art campaign-art--opening"',
    );
    expect(directory).not.toContain('directory-primary-action__copy');
    expect(cover).toMatch(
      /\.directory-cover-art\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*[^;]+;[^}]*z-index:\s*0;/s,
    );
    expect(cover).toMatch(
      /\.directory-cover-art img\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*cover;/s,
    );
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(/\.directory-primary-action\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(
      /@media \(max-width:\s*900px\), \(orientation:\s*portrait\)[\s\S]*\.directory-cover-art img\s*\{[^}]*object-fit:\s*contain;/s,
    );
    expect(entry.lastIndexOf("import './styles/home-cover.css';")).toBeGreaterThan(
      entry.lastIndexOf("import './styles/growth-ledger.css';"),
    );
  });
});
