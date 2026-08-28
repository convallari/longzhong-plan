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
});

describe('player-first handbook entry and reference UI', () => {
  it('keeps the recommended directory action in the lower-right action area', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    expect(directory).toContain('className="directory-primary-action"');
    expect(directory.indexOf('className="directory-primary-action"')).toBeLessThan(
      directory.indexOf('className="directory-saves"'),
    );
    expect(directory).toMatch(
      /preferredSlot === undefined\s*\? '从新野试锋开始'\s*: '续写最近亲历'/s,
    );
    expect(layout).toMatch(
      /\.directory-primary-action\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*4;[^}]*justify-self:\s*end;/s,
    );
    expect(layout).toMatch(/\.directory-saves\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*3;/s);
    expect(responsive).toMatch(
      /\.directory-primary-action\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*auto;/s,
    );
  });

  it('composes the act introduction as a balanced page without an inner text scroller', () => {
    const media = source('apps/game-web/src/components/campaign-media-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(media).toContain('className="campaign-media-reading-flow"');
    expect(media).not.toContain('campaign-media-reading-scroll');
    expect(media.indexOf('className="campaign-media-reading-flow"')).toBeLessThan(
      media.indexOf('className="primary-button act-intro-enter"'),
    );
    expect(layout).toMatch(
      /\.campaign-media-reading\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\) auto;[^}]*overflow:\s*hidden;/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-reading-flow\s*\{[^}]*min-height:\s*0;[^}]*overflow:\s*visible;/s,
    );
    expect(layout).not.toMatch(/\.campaign-media-reading-flow\s*\{[^}]*overflow-y:\s*auto;/s);
  });

  it('lets drawer styling express the attached page without naming it as a 夹页', () => {
    const overlay = source('apps/game-web/src/components/overlay.tsx');
    expect(overlay).not.toContain("kind === 'drawer' ? '夹页'");
    expect(overlay).not.toContain('>夹页<');
    expect(overlay).toContain("kind === 'modal' &&");
  });

  it('keeps player-facing recovery and system copy inside the story world', () => {
    const app = source('apps/game-web/src/app.tsx');
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const sessionTypes = source('apps/game-web/src/act3-world-session-types.ts');
    const errors = source('apps/game-web/src/world-error-message.ts');
    const playerCopy = [app, directory, sessionTypes, errors].join('\n');
    expect(playerCopy).not.toMatch(/真实\s*AI|AI\s*网关|人物推演|后台世界推进|网络或服务/u);
    expect(app).toContain('<h3>人物回应</h3>');
    expect(sessionTypes).toContain('眼下人物无法回应');
    expect(errors).toContain('眼下暂时收不到人物回应');
    expect(app).toContain("checking ? '正在核对…' : '重新检查'");
    expect(app).toContain('再次核对完成；现场仍保持冻结');
    expect(app).not.toContain('合上书签');
  });

  it('keeps the full original text available without dumping it open by default', () => {
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(drawers).toContain('<details className="original-text-entry__transcript">');
    expect(drawers).toContain('展开本回原文 · {entry.paragraphs.length} 段');
    expect(components).toContain('.original-text-entry__transcript');
    expect(components).toContain('.original-text-entry__transcript[open]');
    expect(components).toContain('.overlay-panel--drawer:has(.system-drawer)');
    expect(components).toContain('.overlay-panel--drawer:has(.overlay-body > .empty-state)');
  });
});

describe('six-act recap UI', () => {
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
});

describe('illustrated scene page composition', () => {
  it('keeps every approved illustration complete and places captions inside the image', () => {
    const visual = source('apps/game-web/src/components/campaign-scene-visual.tsx');
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(visual).toContain('scene-visual-figure--${visual.layout}');
    expect(visual).toContain("scenePlate ? 'center top' : visual.objectPosition");
    expect(scene).toContain('scene-spread--visual-${props.page.visual.layout}');
    expect(scene).toContain('<CampaignSceneVisual visual={props.page.visual} scenePlate />');
    expect(components).toMatch(/\.scene-visual-figure img\s*\{[^}]*object-fit:\s*contain;/s);
    expect(layout).toContain('.scene-spread--visual-wide-10-3 .scene-visual-region');
    expect(layout).toContain('.scene-spread--visual-portrait-2-3 .scene-visual-region');
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3 \.campaign-media-layout\s*\{[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\)/s,
    );
    expect(components).toMatch(
      /\.scene-visual-figure--wide-10-3\s*\{[^}]*height:\s*auto;[^}]*grid-template-rows:\s*auto;/s,
    );
    expect(components).toMatch(
      /\.scene-visual-figure--image figcaption\s*\{[^}]*position:\s*absolute;[^}]*bottom:\s*clamp\(/s,
    );
    expect(components).toMatch(
      /\.scene-visual-placeholder figcaption,[^{]+\.scene-visual-figure--strategy figcaption\s*\{[^}]*position:\s*static;/s,
    );
  });

  it('uses wide art as an unobstructed foldout plate and portrait art beside a note rail', () => {
    const components = source('apps/game-web/src/styles/components.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-workbench\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.64fr\) minmax\(360px,\s*1fr\);[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-visual-region\s*\{[^}]*position:\s*relative;[^}]*grid-column:\s*1;[^}]*grid-row:\s*1;[^}]*height:\s*auto;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.left-page--workbench\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*2;[^}]*border:\s*0;[^}]*background:\s*transparent;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.right-page--workbench\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1 \/ 3;[^}]*border:\s*0;[^}]*background:\s*transparent;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-portrait-2-3 \.scene-workbench\s*\{[^}]*grid-template-columns:\s*minmax\(260px,\s*0\.34fr\)\s+minmax\(170px,\s*0\.16fr\)\s+var\(--book-gutter\)\s+minmax\(360px,\s*0\.5fr\);/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-portrait-2-3 \.scene-visual-region\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*1;[^}]*height:\s*100%;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-portrait-2-3 \.left-page--workbench\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1;[^}]*border:\s*0;[^}]*background:\s*transparent;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-portrait-2-3 \.right-page--workbench\s*\{[^}]*grid-column:\s*4;[^}]*grid-row:\s*1;[^}]*border:\s*0;[^}]*background:\s*transparent;/s,
    );
    expect(components).toMatch(/\.scene-sidebar\s*\{[^}]*border:\s*0;[^}]*background:\s*none;/s);
    expect(components).toMatch(
      /\.scene-sidebar__facts\s*\{[^}]*border:\s*0;[^}]*background:\s*none;/s,
    );
    expect(responsive).toMatch(
      /\.scene-spread--reading-left\.scene-spread--visual-wide-10-3 \.scene-workbench,[^{]+\.scene-spread--reading-left\.scene-spread--visual-portrait-2-3 \.scene-workbench\s*\{[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(responsive).not.toMatch(
      /\.scene-spread--reading-left\.scene-spread--visual-(?:wide-10-3|portrait-2-3) \.scene-visual-region\s*\{[^}]*position:\s*absolute;/s,
    );
  });

  it('keeps the right-page action dock outside the scene record scroller', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.right-page--workbench\s*\{[^}]*grid-template-rows:\s*auto minmax\(160px,\s*1fr\) auto;/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench > \.action-dock\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    );
    expect(scene).toContain('!props.view.paused && !props.view.completed && (');
    expect(scene).not.toContain('action-dock--status-only');
  });
});

describe('book page-turn controls', () => {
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
