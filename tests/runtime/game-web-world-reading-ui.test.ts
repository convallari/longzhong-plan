import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

function assertActIntroCopyAndSingleColumn(media: string, layout: string, theme: string): void {
  expect(media).not.toContain('HARD_NODE_CATEGORIES');
  expect(media).not.toContain('历史节点');
  expect(media).not.toContain('故事起点');
  expect(layout).toMatch(
    /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro\s+\.campaign-media-reading-flow\s+> :only-child\s*\{[^}]*grid-column:\s*2;/s,
  );
  expect(theme).not.toMatch(
    /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.act-transition-section--situation\s*\{[^}]*padding-right:\s*clamp\(180px,/s,
  );
}

const PLAYER_STYLE_PATHS = [
  'apps/game-web/src/styles/layout.css',
  'apps/game-web/src/styles/components.css',
  'apps/game-web/src/styles/v3-theme.css',
  'apps/game-web/src/styles/v3-responsive.css',
  'apps/game-web/src/styles/growth-feedback.css',
  'apps/game-web/src/styles/growth-ledger.css',
  'apps/game-web/src/styles/home-cover.css',
  'apps/game-web/src/styles/book-material-polish.css',
  'apps/game-web/src/styles/campaign-image-coverage.css',
] as const;

describe('six-act reading and recap UI', () => {
  it('keeps player-visible typography above an inclusive readability floor', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const playerStyles = [tokens, ...PLAYER_STYLE_PATHS.map(source)].join('\n');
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

  it('uses one bundled reading face with expressive type reserved for titles and bookmarks', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const fontReadme = source('apps/game-web/src/assets/fonts/README.md');
    const playerStyles = [tokens, ...PLAYER_STYLE_PATHS.map(source)].join('\n');
    const readingFont = 'apps/game-web/src/assets/fonts/SourceHanSerifCN-VF.ttf.woff2';

    expect(existsSync(join(process.cwd(), readingFont))).toBe(true);
    expect(fontReadme).toContain('Source Han Serif CN（思源宋体简体中文可变版）');
    expect(fontReadme).toContain('v2.003R');
    expect(fontReadme).toContain(
      '556749BA783B148FA1F48644E8883E5B9351F01ABD0D1FAAD0BA24A21185E76A',
    );
    expect(tokens).toMatch(
      /@font-face\s*{[^}]*font-family:\s*'Longzhong Source Serif';[^}]*SourceHanSerifCN-VF\.ttf\.woff2[^}]*font-display:\s*swap;[^}]*font-weight:\s*250 900;/s,
    );
    expect(tokens).toContain("--font-text: 'Longzhong Source Serif', 'Noto Serif CJK SC', serif;");
    expect(tokens).toContain(
      "--font-display: 'Smiley Sans', 'Longzhong Source Serif', 'Noto Serif CJK SC', serif;",
    );
    expect(tokens).toContain(
      "'LXGW Marker Gothic Bookmark', 'Longzhong Source Serif', 'Noto Serif CJK SC', serif;",
    );
    expect(playerStyles).not.toMatch(
      /Microsoft YaHei|Noto Sans CJK SC|KaiTi|STKaiti|FangSong|SimSun|--font-literary/,
    );
    expect(components).toMatch(
      /\.scene-line--narration\s*{[^}]*font-family:\s*var\(--font-text\);/s,
    );
    expect(components).toMatch(
      /\.journal-subtabs button\s*{[^}]*font-family:\s*var\(--font-text\);/s,
    );
    expect(theme).toMatch(
      /\.scene-character-link > strong,[^{]+\.scene-line strong\s*{[^}]*font-family:\s*var\(--font-text\);/s,
    );
    expect(theme).toMatch(
      /h1,[^{]+h2,[^{]+\.scene-title,[^{]+\.overlay-heading h2\s*{[^}]*font-family:\s*var\(--font-display\);/s,
    );
    expect(theme).toMatch(/\.book-tab\s*{[^}]*font-family:\s*var\(--font-bookmark\);/s);
  });
});

describe('player-first handbook entry and reference UI', () => {
  it('keeps the chapter home identical and moves every saved record into system', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const system = source('apps/game-web/src/components/system-drawer.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(directory).toContain('className="directory-primary-action"');
    expect(directory).toContain('从新野试锋开始');
    expect(directory).not.toContain('preferredSlot');
    expect(directory).not.toContain('DirectorySaveIndex');
    expect(directory).not.toContain('slot-list');
    expect(system).toContain('<h3>亲历记录</h3>');
    expect(system).toContain('<WorldSaveRecords');
    expect(system).toContain('activeSlotId={session.activeSlotId}');
    expect(system).toContain('id="system-response-status"');
    expect(system).toContain('暂时不能开始或续写亲历');
    expect(layout).toMatch(
      /\.directory-primary-action\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*3;[^}]*justify-self:\s*end;/s,
    );
    expect(layout).not.toContain('.directory-spread--fresh');
  });

  it('composes the act introduction as a balanced page without an inner text scroller', () => {
    const media = source('apps/game-web/src/components/campaign-media-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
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
    expect(layout).toMatch(
      /\.campaign-media-spread--intro \.campaign-media-reading-flow\s*\{[^}]*width:\s*min\(100%,\s*112ch\);[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(theme).toMatch(
      /\.campaign-media-spread--intro \.act-transition-section--situation\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.campaign-media-reading-flow\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.campaign-media-layout\s*\{[^}]*--act-intro-card-overlap:\s*clamp\(28px,\s*3vh,\s*40px\);[^}]*position:\s*relative;[^}]*grid-template:\s*auto minmax\(0,\s*1fr\)\s*\/\s*minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro\s+\.scene-visual-figure--wide-10-3\s*\{[^}]*align-self:\s*start;[^}]*height:\s*auto;[^}]*grid-template-rows:\s*auto;/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro\s+\.scene-visual-figure--wide-10-3\s+img\s*\{[^}]*height:\s*auto;[^}]*object-fit:\s*contain;/s,
    );
    expect(theme).toMatch(
      /\.campaign-media-spread--intro \.campaign-media-visual\s*\{[^}]*padding:\s*0;[^}]*border:\s*0;[^}]*background:\s*transparent;[^}]*box-shadow:\s*none;/s,
    );
    expect(theme).toMatch(
      /\.campaign-media-spread--intro \.scene-visual-figure--image figcaption\s*\{[^}]*display:\s*none;/s,
    );
    expect(theme).toMatch(
      /\.campaign-media-spread--intro \.act-intro-bridge,[^{]+\.campaign-media-spread--intro \.act-transition-section--situation\s*\{[^}]*align-self:\s*end;[^}]*background:\s*rgb\(255 250 234 \/ 94%\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.campaign-media-reading\s*\{[^}]*grid-row:\s*2;[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto;[^}]*margin-top:\s*calc\(-1 \* var\(--act-intro-card-overlap\)\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.campaign-media-reading-flow\s*\{[^}]*align-self:\s*start;[^}]*align-items:\s*end;/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread--wide-10-3\.campaign-media-spread--intro \.act-intro-enter\s*\{[^}]*grid-row:\s*3;/s,
    );
    expect(theme).toMatch(
      /\.campaign-media-spread--intro \.act-transition-section--impact\s*\{[^}]*padding:\s*6px 0 0;[^}]*background:\s*transparent;/s,
    );
    assertActIntroCopyAndSingleColumn(media, layout, theme);
    expect(layout).not.toMatch(/\.campaign-media-reading-flow\s*\{[^}]*overflow-y:\s*auto;/s);
  });
});

describe('player-first attached pages', () => {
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
    expect(app).toContain('<SystemDrawer');
    const system = source('apps/game-web/src/components/system-drawer.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(system).not.toContain('<summary>人物如何回应</summary>');
    expect(system).not.toContain('你说出或尝试的事会先留在现场');
    expect(layout).not.toContain('.system-help');
    expect(system).toContain('重新检查人物回应');
    expect(app).not.toContain('只有符合人物所知、所能与眼前情势的内容才会写入亲历');
    expect(app).not.toContain('音效只响应当下操作，不写入剧情存档，也不会在重载时重播历史。');
    expect(sessionTypes).toContain('眼下人物无法回应');
    expect(errors).toContain('无法连接试玩站');
    expect(errors).not.toContain('人物回应暂时没有送回来');
    expect(app).toContain("checking ? '正在核对…' : '重新检查'");
    expect(app).toContain('再次核对完成；现场仍保持冻结');
    expect(app).not.toContain('合上书签');
  });

  it('keeps the full original text available without dumping it open by default', () => {
    const originalText = source('apps/game-web/src/components/original-text-drawer.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(originalText).toContain('<details');
    expect(originalText).toContain('className="original-text-entry__transcript"');
    expect(originalText).toContain('展开本回原文 · {entry.paragraphs.length} 段');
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
    const coverage = source('apps/game-web/src/styles/campaign-image-coverage.css');
    expect(recap).toContain('事情走到这里');
    expect(recap).toContain('你做过的事');
    expect(recap).toContain('人物余响');
    expect(recap).toContain('尚未了结');
    expect(recap).toContain('item.actId === page.actId');
    expect(recap).toContain("fact.category !== 'duty_result' && fact.category !== 'cost'");
    expect(recap).toContain("items={recapFactTexts(page.recap, ['player_contribution'])}");
    expect(recap).toContain('<CampaignSceneVisual visual={page.visual} />');
    expect(components).toContain('.recap-detail-grid');
    expect(components).toContain('.recap-detail-card');
    expect(coverage).toContain('.recap-page__visual');
  });

  it('keeps recap and act-intro wording inside the story world', () => {
    const media = source('apps/game-web/src/components/campaign-media-page.tsx');
    const recap = source('apps/game-web/src/components/campaign-recap-page.tsx');
    const settlement = source('packages/game-domain/src/campaign/campaign-act-settlement.ts');
    const summaryPrompt = source('apps/ai-gateway/src/deepseek-auxiliary-operations.ts');
    const playerFacingCopy = [media, recap, settlement, summaryPrompt].join('\n');

    expect(playerFacingCopy).toContain('上一幕留下的事');
    expect(playerFacingCopy).toContain('眼前的局势');
    expect(playerFacingCopy).toContain('这页记事尚未成篇');
    expect(playerFacingCopy).not.toContain('系统会先补齐尚未成文的幕记');
    expect(playerFacingCopy).not.toContain('不会随当前幕重排');
    expect(playerFacingCopy).not.toContain('玩家互动记录');
    expect(playerFacingCopy).toContain('不要把 facts、category、sourceId');
  });
});

describe('third-act reading affordances', () => {
  it('makes dialogue and narration visually distinct', () => {
    const components = source('apps/game-web/src/styles/components.css');
    expect(components).toMatch(/\.scene-line--dialogue\s*\{[^}]*border-left:[^}]*var\(--coral\)/s);
    expect(components).toMatch(
      /\.scene-line--narration\s*\{[^}]*border-left:[^}]*background:[^}]*font-family:\s*var\(--font-text\)/s,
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
    expect(visual).toContain("background ? 'center top' : visual.objectPosition");
    expect(scene).toContain('scene-spread--visual-${props.page.visual.layout}');
    expect(scene).toContain('<CampaignSceneVisual visual={props.page.visual} background />');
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
});

describe('scene layout contracts', () => {
  it('keeps the fifth-act formation route legible over its new field illustration', () => {
    const visual = source('apps/game-web/src/components/campaign-scene-visual.tsx');
    const coverage = source('apps/game-web/src/styles/campaign-image-coverage.css');
    expect(visual).toContain('visual.backdrop !== undefined');
    expect(visual).toContain('scene-visual-strategy__backdrop');
    expect(visual).toContain('<StrategyRoute />');
    expect(coverage).toContain('.scene-visual-figure--strategy-with-backdrop');
    expect(coverage).toMatch(
      /\.scene-visual-figure--strategy-with-backdrop \.scene-visual-strategy__backdrop\s*\{[^}]*object-fit:\s*cover;/s,
    );
  });

  it('keeps scene art as the spread background while current-scene facts remain on the right', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.scene-current\s*\{[^}]*display:\s*grid;[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(/\.scene-current__body\s*\{[^}]*display:\s*grid;[^}]*min-height:\s*0;/s);
    expect(layout).toMatch(
      /\.scene-spread--visual-wide-10-3 \.scene-visual-region,[^{]+\.scene-spread--visual-strategy-map \.scene-visual-region\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*grid-column:\s*1 \/ -1;/s,
    );
    expect(layout).toMatch(
      /\.scene-spread--visual-portrait-2-3 \.scene-visual-region\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0 auto 0 0;/s,
    );
    expect(scene.indexOf('className="scene-visual-region"')).toBeLessThan(
      scene.indexOf('className="left-page left-page--workbench scene-record-page"'),
    );
    expect(scene).not.toContain(
      'className="scene-current__body">\n              <div className="scene-visual-region"',
    );
    expect(layout).not.toContain('opacity: 0.88;');
    expect(layout).not.toContain('filter: saturate(0.9) contrast(0.96);');
  });

  it('keeps the right-page action dock outside the left-page scene record scroller', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.right-page--workbench\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\) auto auto;/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench > \.action-dock\s*\{[^}]*grid-row:\s*3;[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    );
    expect(layout).toMatch(
      /\.scene-current\s*\{[^}]*grid-row:\s*2;[^}]*background:[^}]*linear-gradient/s,
    );
    expect(scene).toContain('!props.view.paused && !props.view.completed && (');
    expect(scene).toContain('className="page-story-viewport page-story-viewport--left"');
    expect(scene).not.toContain('action-dock--status-only');
  });

  it('expands the current-scene summary instead of adding a second scroller on a single leaf', () => {
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    expect(responsive).toMatch(
      /\.scene-spread--single-interaction \.scene-sidebar\s*\{[^}]*max-height:\s*none;[^}]*overflow-y:\s*visible;/s,
    );
  });

  it('keeps the mini-game start button above the single-page action composer', () => {
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    const components = source('apps/game-web/src/styles/components.css');
    expect(responsive).toMatch(
      /\.scene-spread--single-interaction \.scene-current__body--with-minigame \.scene-sidebar\s*\{[^}]*max-height:\s*clamp\(104px,\s*22vh,\s*190px\);[^}]*overflow-y:\s*auto;/s,
    );
    expect(components).toMatch(
      /\.campaign-minigame-entry\s*\{[^}]*position:\s*relative;[^}]*padding-right:\s*clamp\(148px,\s*18vw,\s*220px\);/s,
    );
    expect(components).toMatch(
      /\.campaign-minigame-entry__button\s*\{[^}]*position:\s*absolute;[^}]*top:\s*14px;[^}]*right:\s*0;/s,
    );
    expect(responsive).toMatch(
      /\.campaign-minigame-entry__button\s*\{[^}]*position:\s*static;[^}]*justify-self:\s*start;/s,
    );
  });
});

describe('book page-turn controls', () => {
  it('wires previous and next page buttons to actual reading spreads', () => {
    const app = source('apps/game-web/src/app.tsx');
    const turner = source('apps/game-web/src/components/book-page-turner.tsx');
    expect(app).toContain('useCampaignBookPosition(session.view, singlePage)');
    expect(app).toContain('const next = moveWorldReadingPosition(');
    expect(app).toContain("const sceneSingleLeaf = singlePage && page?.kind === 'scene'");
    expect(app).toContain("side: sceneSingleLeaf ? 'right' : side");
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

  it('uses a button cue for in-page advance actions instead of paper page rustle', () => {
    const app = source('apps/game-web/src/app.tsx');
    const mediaPage = source('apps/game-web/src/components/campaign-media-page.tsx');
    const turn = source('apps/game-web/src/components/use-book-page-turn.ts');

    expect(mediaPage).toContain('onClick={props.onAdvance}');
    expect(mediaPage).toContain('onNext={props.onNext}');
    expect(app).toContain('onAdvance={() => pageTurn.advance(next)}');
    expect(turn).toContain("cue: BookPageTurnCue = 'page'");
    expect(turn).toContain("advance: (action: () => void) => turn('next', action, 'confirm')");
  });
});
