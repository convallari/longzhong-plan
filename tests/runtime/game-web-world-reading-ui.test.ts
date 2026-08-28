import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('six-act reading and recap UI', () => {
  it('keeps player-visible typography above an inclusive readability floor', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const playerStyles = [
      tokens,
      source('apps/game-web/src/styles/layout.css'),
      source('apps/game-web/src/styles/components.css'),
      source('apps/game-web/src/styles/v3-theme.css'),
      source('apps/game-web/src/styles/v3-responsive.css'),
    ].join('\n');
    expect(tokens).toContain('--type-narration: clamp(1.125rem, 1.2vw, 1.375rem);');
    expect(tokens).toContain('--type-dialogue: clamp(1.125rem, 1.2vw, 1.375rem);');
    expect(tokens).toContain('--type-thought: clamp(1.125rem, 1.2vw, 1.375rem);');
    expect(tokens).toContain('--type-action: clamp(1.0625rem, 1.05vw, 1.25rem);');
    expect(tokens).toContain('--type-meta: clamp(1rem, 0.95vw, 1.125rem);');
    expect(tokens).toMatch(
      /body\s*\{[^}]*font-size:\s*clamp\(1\.0625rem,\s*1\.05vw,\s*1\.25rem\);/s,
    );
    expect(playerStyles).not.toMatch(/font-size:\s*(?:10|11|12|13|14|15)px;/);
    expect(playerStyles).not.toMatch(/font-size:\s*clamp\((?:10|11|12|13|14|15)px,/);
    expect(playerStyles).not.toMatch(/font-size:\s*0\.\d+em;/);
    expect(playerStyles).not.toMatch(/font:\s*(?:10|11|12|13|14|15)px\//s);
  });

  it('reserves a separate desktop row for the enlarged directory action', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.directory-spread\s*\{[^}]*grid-template:\s*8% 58% minmax\(0, 1fr\) auto\s*\/\s*minmax\(0, 1fr\) minmax\(0, 1fr\);/s,
    );
    expect(layout).toMatch(/\.directory-actions\s*\{[^}]*grid-row:\s*4;/s);
    expect(layout).toContain('.directory-actions {\n    position: static;');
  });

  it('turns the recap spread into a structured settlement without repeating settlement facts', () => {
    const recap = source('apps/game-web/src/components/campaign-recap-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(recap).toContain('关键节点');
    expect(recap).toContain('亲卫所为');
    expect(recap).toContain('人物与补救');
    expect(recap).toContain('带入下一幕');
    expect(recap).toContain('item.actId === page.actId');
    expect(recap).toContain("fact.category !== 'duty_result' && fact.category !== 'cost'");
    expect(recap).toContain("items={recapFactTexts(page.recap, ['player_contribution'])}");
    expect(components).toContain('.recap-detail-grid');
    expect(components).toContain('.recap-detail-card');
  });
});

describe('third-act reading affordances', () => {
  it('makes dialogue and narration visually distinct', () => {
    const components = source('apps/game-web/src/styles/components.css');
    expect(components).toMatch(/\.scene-line--dialogue\s*\{[^}]*border-left:[^}]*var\(--coral\)/s);
    expect(components).toMatch(
      /\.scene-line--narration\s*\{[^}]*border-left:[^}]*background:[^}]*font-family:\s*var\(--font-literary\)/s,
    );
    expect(components).toMatch(
      /\.scene-line__delivery\s*\{[^}]*font-size:\s*var\(--type-meta\);[^}]*font-weight:\s*400;/s,
    );
  });

  it('uses the act heading as the only scene heading', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(scene).not.toContain('className="scene-chapter-label"');
    expect(scene).toContain('{presentation.chapterLabel}');
    expect(scene).not.toContain('{presentation.title}');
  });

  it('wires previous and next page buttons to actual reading spreads', () => {
    const app = source('apps/game-web/src/app.tsx');
    const turner = source('apps/game-web/src/components/book-page-turner.tsx');
    expect(app).toContain('useCampaignBookPosition(session.view, singlePage)');
    expect(app).toContain('const next = moveWorldReadingPosition(');
    expect(app).toContain('pages.findIndex((page) => page.pageId === selectedPageId)');
    expect(turner).toContain('disabled={!canPrevious}');
    expect(turner).toContain('disabled={!canNext}');
    expect(turner).toContain('onClick={onPrevious}');
    expect(turner).toContain('onClick={onNext}');
    expect(turner).not.toContain('type="button" disabled>');
  });
});
