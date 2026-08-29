import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('opening home cover', () => {
  it('shows the complete opening art with a useful chapter, mission, and metric overview', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const cover = source('apps/game-web/src/styles/home-cover.css');
    const entry = source('apps/game-web/src/main.tsx');

    expect(directory).toContain(
      'className="directory-cover-art campaign-art campaign-art--opening"',
    );
    expect(directory).not.toContain('directory-primary-action__copy');
    expect(directory).toContain('className="directory-chapter-brief"');
    expect(directory).toContain('本章任务');
    expect(directory).toContain('四项亲卫记录 · 初始均为 50');
    expect(directory).toContain('<dt>洞察</dt>');
    expect(directory).toContain('<dt>身手</dt>');
    expect(directory).toContain('<dt>协同</dt>');
    expect(directory).toContain('<dt>信义</dt>');
    expect(cover).toMatch(
      /\.directory-cover-art\s*\{[^}]*position:\s*absolute;[^}]*width:\s*calc\(100% - 24px\);[^}]*z-index:\s*0;/s,
    );
    expect(cover).toMatch(
      /\.directory-cover-art img\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*contain;/s,
    );
    expect(cover).toMatch(
      /\.directory-cover-art img\s*\{[^}]*object-fit:\s*contain;[^}]*object-position:\s*center top;/s,
    );
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(/\.directory-chapter-brief\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(/\.directory-primary-action\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*4;/s);
    expect(cover).toMatch(
      /@media \(max-width:\s*900px\), \(orientation:\s*portrait\)[\s\S]*\.directory-cover-art\s*\{[^}]*width:\s*calc\(100% - 14px\);[\s\S]*\.directory-chapter-brief\s*\{[^}]*grid-row:\s*4;/s,
    );
    expect(entry.lastIndexOf("import './styles/home-cover.css';")).toBeGreaterThan(
      entry.lastIndexOf("import './styles/growth-ledger.css';"),
    );
  });
});
