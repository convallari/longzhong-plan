import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('game-web confirmed V3 hand-drawn chronicle direction', () => {
  it('keeps V3 as the only current product and token baseline', () => {
    const truth = source('docs/product/SOURCE_OF_TRUTH.md');
    const tokens = source('docs/design/UI_VISUAL_TOKENS_V3.md');
    expect(truth).toContain('V3“风格化手绘战记册”');
    expect(truth).toContain('V2与A“清朗册页”只作历史对照');
    expect(tokens).toContain('状态：已确认的现行基线');
    expect(tokens).toContain('外部内页参考只用于提炼视觉语言');
    expect(tokens).toContain('不得复制其食谱信息架构');
  });

  it('uses the confirmed coral action and warm illustrated-book palette', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    expect(tokens).toMatch(/--action:\s*#e7694f/);
    expect(tokens).toMatch(/--paper:\s*#fffdf5/);
    expect(tokens).toMatch(/--sunny:\s*#f3b942/);
    expect(tokens).toMatch(/--leaf:\s*#80aa5c/);
    expect(tokens).toMatch(/--lake:\s*#66aeba/);
  });

  it('keeps one physical book edge, a full-height gutter, and edge-bound bookmarks', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(theme).toContain('var(--book-edge-lake)');
    expect(theme).toContain('var(--book-edge-sunny)');
    expect(theme).toContain('var(--book-edge-coral)');
    expect(theme).not.toContain('border: var(--outline-hand)');
    expect(theme).not.toMatch(/border:\s*[34]px solid var\(--ink-strong\)/);
    expect(layout).toMatch(/\.book-spread::after\s*{[^}]*top:\s*0;[^}]*bottom:\s*0;/s);
    expect(layout).toMatch(
      /\.book-tab-rail\s*{[^}]*position:\s*absolute;[^}]*left:\s*calc\(100% - 2px\);/s,
    );
  });
});

describe('game-web V3 reading layout and component constraints', () => {
  it('fits the real browser content viewport and hard-stops body copy before the gutter', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(tokens).toMatch(/body\s*{[^}]*overflow:\s*hidden;/s);
    expect(tokens).toMatch(/#root\s*{[^}]*height:\s*100dvh;[^}]*padding:/s);
    expect(layout).toMatch(
      /\.game-book-shell\s*{[^}]*width:\s*min\(1440px,\s*100%,\s*calc\(\(100dvh - 24px\) \* 16 \/ 9\)\);/s,
    );
    expect(layout).toMatch(/\.story-scroll\s*{[^}]*overflow-x:\s*hidden;/s);
    expect(layout).toMatch(/\.scene-line > span\s*{[^}]*overflow-wrap:\s*anywhere;/s);
    expect(layout).toMatch(/\.right-page\s*{[^}]*overflow:\s*hidden;/s);
  });

  it('renders two physical leaf folios and disables an unreachable page corner', () => {
    const component = source('apps/game-web/src/components/scene-page.tsx');
    expect(component).toContain('disabled={busy || turning || !turns.previous}');
    expect(component).toContain('disabled={busy || turning || !turns.next}');
    expect(component).toContain('page-folio page-folio--left');
    expect(component).toContain('{view.pagination.leftFolio}');
    expect(component).toContain('page-folio page-folio--right');
    expect(component).toContain('{view.pagination.rightFolio}');
    expect(component).not.toContain('第 {view.pagination.index + 1} / {view.pagination.count} 页');
  });

  it('gives both leaves useful story content and never uses a decorative empty illustration field', () => {
    const page = source('apps/game-web/src/components/scene-page.tsx');
    const reading = source('apps/game-web/src/components/scene-reading-layout.tsx');
    const visual = source('apps/game-web/src/components/page-visual.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(reading).toContain('page-story page-story--${props.side}');
    expect(page).toContain('<ReadingPage side="left"');
    expect(page).toContain('side="right"');
    expect(page).toContain('splitWorkbenchEntries(readableEntries)');
    expect(page).toContain('className="scene-sidebar"');
    expect(page).toContain('scene-workbench');
    expect(page).toContain('scene-illustration-layout--establishing');
    expect(page).toContain('scene-illustration-layout--${mode}');
    expect(layout).toMatch(
      /\.left-page--workbench\s*{[^}]*grid-template-columns:\s*minmax\(150px,[^;]+minmax\(0,\s*1fr\);/s,
    );
    expect(visual).toContain('此刻所见');
    expect(visual).not.toContain('scene-anchor__field');
    expect(visual).not.toContain('风声、脚步与人物的位置仍在这一刻延续。');
  });
});

describe('game-web V3 reading overflow and auxiliary surfaces', () => {
  it('keeps the scene heading in the first toolbar row and bounds establishing-page copy', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(/\.toolbar-button--return\s*{[^}]*grid-row:\s*1;/s);
    expect(layout).toMatch(/\.scene-heading\s*{[^}]*grid-row:\s*1;/s);
    expect(layout).toMatch(
      /\.scene-illustration-layout--establishing\s*{[^}]*grid-template-rows:\s*minmax\(0,\s*44%\)\s+minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.scene-illustration-layout__story\s*{[^}]*display:\s*grid;[^}]*overflow:\s*hidden;/s,
    );
  });

  it('keeps synced source reading and optional questions out of the ordinary story stream', () => {
    const architecture = source('docs/design/UI_CONTENT_ARCHITECTURE_V1.md');
    expect(architecture).toContain('史页游标');
    expect(architecture).toContain('正文不显示逐段“对应原著”标记');
    expect(architecture).toContain('问答插卡不改变实体页码');
    expect(architecture).toContain('试版，不是冻结基线');
  });

  it('keeps every side-sheet inside the browser viewport and scrolls only its body', () => {
    const components = source('apps/game-web/src/styles/components.css');
    const overlay = source('apps/game-web/src/components/overlay.tsx');
    expect(components).toMatch(
      /\.overlay-backdrop\s*{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);[^}]*overflow:\s*hidden;/s,
    );
    expect(components).toMatch(
      /\.overlay-panel--drawer\s*{[^}]*min-height:\s*0;[^}]*max-height:\s*100dvh;/s,
    );
    expect(components).toMatch(/\.overlay-body\s*{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/s);
    expect(overlay).toContain('event.stopImmediatePropagation()');
  });

  it('loads the official local display font with its license while leaving body copy quiet', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const components = source('apps/game-web/src/styles/components.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const license = source('apps/game-web/src/assets/fonts/OFL-1.1.txt');
    const font = statSync('apps/game-web/src/assets/fonts/SmileySans-Oblique.woff2');
    expect(font.size).toBe(1_150_924);
    expect(license).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(tokens).toMatch(/@font-face\s*{[^}]*font-family:\s*'Smiley Sans'/s);
    expect(tokens).toContain("url('../assets/fonts/SmileySans-Oblique.woff2')");
    expect(tokens).toContain('font-display: swap');
    expect(components).toMatch(/\.scene-line\s*{[^}]*font-family:\s*var\(--font-text\)/s);
    expect(theme).toMatch(
      /\.scene-heading \.scene-title\s*{[^}]*font-family:\s*var\(--font-display\);[^}]*font-weight:\s*400;/s,
    );
  });
});

describe('game-web V3 physical book semantics', () => {
  it('uses one continuous sewn-book fold without contradictory metal rings', () => {
    const frame = source('apps/game-web/src/components/book-frame.tsx');
    const directory = source('apps/game-web/src/components/chapter-directory.tsx');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(frame).toContain('export function BookDecorations()');
    expect(frame).toContain('<BookDecorations />');
    expect(directory).toContain('<BookDecorations />');
    expect(frame).toContain('aria-hidden="true"');
    expect(frame).not.toContain('book-binding-ring');
    expect(theme).not.toContain('.book-binding-ring');
    expect(theme).toMatch(/\.book-decorations\s*{[^}]*pointer-events:\s*none;/s);
  });

  it('prints scene art into the page instead of floating it with tape or shadows', () => {
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(theme).toMatch(/\.media-slot\s*{[^}]*border:\s*0;[^}]*box-shadow:\s*none;/s);
    expect(theme).toMatch(/\.media-slot::before\s*{[^}]*display:\s*none;/s);
    expect(theme).toMatch(/\.scene-anchor\s*{[^}]*border:\s*0;[^}]*box-shadow:\s*none;/s);
  });

  it('turns the two outer paper corners into the labelled page controls', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(layout).toMatch(/\.page-turner\s*{[^}]*inset:\s*0;[^}]*pointer-events:\s*none;/s);
    expect(layout).toMatch(
      /\.page-turn\s*{[^}]*position:\s*absolute;[^}]*bottom:\s*-5px;[^}]*pointer-events:\s*auto;/s,
    );
    expect(layout).toMatch(/\.page-turn--previous\s*{[^}]*left:\s*-8px;/s);
    expect(layout).toMatch(/\.page-turn--next\s*{[^}]*right:\s*-8px;/s);
    expect(theme).toMatch(/\.scene-spread \.book-paper-corner\s*{[^}]*display:\s*none;/s);
    expect(theme).toMatch(
      /\.page-turn:focus-visible\s*{[^}]*outline:\s*0;[^}]*inset 0 0 0 3px var\(--focus\)/s,
    );
  });

  it('keeps the single opening action coral when hovered', () => {
    const components = source('apps/game-web/src/styles/components.css');
    expect(components).toMatch(
      /\.choice-button--primary:hover\s*{[^}]*background:\s*linear-gradient\([^}]*#a9372f/s,
    );
    expect(components).toMatch(/\.choice-button--primary small\s*{[^}]*color:\s*#fffdf5;/s);
  });

  it('reserves the dialogue name column for spoken lines instead of squeezing narration', () => {
    const component = source('apps/game-web/src/components/scene-lines.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(component).toContain("line.speakerName === null ? 'unspoken' : 'spoken'");
    expect(layout).toMatch(
      /\.scene-spread--dialogue \.story-scroll \.scene-line--spoken\s*{[^}]*grid-template-columns:\s*4\.6em 1fr;/s,
    );
    expect(layout).not.toMatch(
      /\.scene-spread--dialogue \.story-scroll \.scene-line\s*{[^}]*grid-template-columns:/s,
    );
  });

  it('preserves the reading position while appending turns on one continuous stage', () => {
    const component = source('apps/game-web/src/components/scene-page.tsx');
    const reading = source('apps/game-web/src/components/scene-reading-layout.tsx');
    expect(reading).toContain('mergeEntries(current, additions)');
    expect(reading).toContain('view.page.continuityId');
    expect(reading).not.toContain('scrollHeight');
    expect(component).toContain('useReadingEntries(props)');
  });

  it('records that every fixed page region and every intentional blank area needs player value', () => {
    const review = source('docs/development/PLAYER_FIRST_EXPERIENCE_REVIEW.md');
    expect(review).toContain('页面区域价值规则');
    expect(review).toContain('没有真实内容的区域必须折叠、让位或由正文接管');
    expect(review).toContain('留白只能用于明确的阅读节奏、视觉焦点或中缝安全区');
  });
});
