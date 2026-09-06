import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('opening home cover', () => {
  it('shows the complete opening art while keeping the first decision ahead of system detail', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const cover = source('apps/game-web/src/styles/home-cover.css');
    const entry = source('apps/game-web/src/main.tsx');

    expect(directory).toContain(
      'className="directory-cover-art campaign-art campaign-art--opening"',
    );
    expect(directory).not.toContain('directory-primary-action__copy');
    expect(directory).toContain('className="directory-chapter-brief"');
    expect(directory).toContain('入场之前');
    expect(directory).toContain('职责和四项记录可随时在“目标”查看');
    expect(directory).not.toContain('四项亲卫记录 · 初始均为 50');
    expect(directory).not.toContain('className="directory-metric-list"');
    expect(cover).toMatch(
      /\.directory-cover-art\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*z-index:\s*0;[^}]*width:\s*100%;[^}]*height:\s*100%;/s,
    );
    expect(cover).toMatch(
      /\.directory-cover-art img\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*contain;/s,
    );
    expect(cover).toMatch(
      /\.directory-cover-art img\s*\{[^}]*object-fit:\s*contain;[^}]*object-position:\s*center center;/s,
    );
    expect(cover).not.toContain('.directory-cover-art::after');
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*isolation:\s*isolate;/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*background:\s*rgb\(255 250 234 \/ 94%\);/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*border:\s*0;/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*padding:/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*width:\s*min\(100%,\s*35rem\);/s);
    expect(cover).toMatch(/\.directory-intro\s*\{[^}]*justify-self:\s*start;/s);
    expect(cover).not.toMatch(/\.directory-intro\s*\{[^}]*box-shadow:\s*4px\s+4px\s+0/s);
    expect(cover).toMatch(/\.directory-chapter-brief\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*3;/s);
    expect(cover).toMatch(/\.directory-primary-action\s*\{[^}]*z-index:\s*2;[^}]*grid-row:\s*4;/s);
    expect(cover).toMatch(
      /@media \(max-width:\s*900px\), \(orientation:\s*portrait\)[\s\S]*\.directory-chapter-brief\s*\{[^}]*grid-row:\s*4;/s,
    );
    expect(entry.lastIndexOf("import './styles/home-cover.css';")).toBeGreaterThan(
      entry.lastIndexOf("import './styles/growth-ledger.css';"),
    );
  });
});
