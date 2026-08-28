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

  it('keeps every approved illustration visible and selects a layout from its real aspect ratio', () => {
    const visual = source('apps/game-web/src/components/campaign-scene-visual.tsx');
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(visual).toContain('scene-visual-figure--${visual.layout}');
    expect(scene).toContain('scene-spread--visual-${props.page.visual.layout}');
    expect(components).toMatch(/\.scene-visual-figure img\s*\{[^}]*object-fit:\s*contain;/s);
    expect(layout).toContain('.scene-spread--visual-wide-10-3 .scene-visual-region');
    expect(layout).toContain('.scene-spread--visual-portrait-2-3 .scene-visual-region');
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3 \.campaign-media-layout\s*\{[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\)/s,
    );
    expect(components).toMatch(
      /\.scene-visual-figure--wide-10-3\s*\{[^}]*height:\s*auto;[^}]*grid-template-rows:\s*auto auto;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-workbench\s*\{[^}]*position:\s*relative;[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-visual-region\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*height:\s*100%;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.right-page--workbench\s*\{[^}]*grid-row:\s*1;[^}]*background:/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.left-page--workbench\s*\{[^}]*align-self:\s*start;[^}]*height:\s*fit-content;[^}]*max-height:\s*min\(52%,\s*430px\);/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench\s*\{[^}]*grid-template-rows:\s*auto minmax\(160px,\s*1fr\) auto;/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench > \.action-dock\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    );
    expect(scene).toContain('!props.view.paused && !props.view.completed && (');
    expect(scene).not.toContain('action-dock--status-only');
  });

  it('wires previous and next page buttons to actual reading spreads', () => {
    const app = source('apps/game-web/src/app.tsx');
    const turner = source('apps/game-web/src/components/book-page-turner.tsx');
    expect(app).toContain('useCampaignBookPosition(session.view, singlePage)');
    expect(app).toContain('const next = moveWorldReadingPosition(');
    expect(app).toContain('pages.findIndex((page) => page.pageId === selectedPageId)');
    expect(turner).toContain('disabled={!canPrevious || turning}');
    expect(turner).toContain('disabled={!canNext || turning}');
    expect(turner).toContain('onClick={onPrevious}');
    expect(turner).toContain('onClick={onNext}');
    expect(turner).not.toContain('type="button" disabled>');
  });

  it('binds deliberate page turns to the book surface and respects reduced motion', () => {
    const app = source('apps/game-web/src/app.tsx');
    const turn = source('apps/game-web/src/components/use-book-page-turn.ts');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(app).toContain('pageTurn.previous(previous)');
    expect(app).toContain('pageTurn.next(next)');
    expect(app).toContain('className="campaign-reading-transition"');
    expect(app).toContain('data-page-turn={pageTurn.direction ?? undefined}');
    expect(turn).toContain("'(prefers-reduced-motion: reduce)'");
    expect(turn).toContain('setTimeout(action, PAGE_TURN_COMMIT_MS)');
    expect(layout).toContain(".campaign-reading-transition[data-page-turn='next']::before");
    expect(layout).toContain(".campaign-reading-transition[data-page-turn='previous']::before");
  });
});
