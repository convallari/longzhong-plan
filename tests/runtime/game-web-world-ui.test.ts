import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('six-act opening screen', () => {
  it('uses the dedicated title artwork on the opening screen without cropping it', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const titleArt = 'apps/game-web/public/assets/art/lz_chapter_start_title_v001.png';
    expect(directory).toContain('/assets/art/lz_chapter_start_title_v001.png');
    expect(directory).not.toContain('/assets/art/lz_act00_newye_establishing_v001.png');
    expect(components).toMatch(/\.campaign-art--opening img\s*\{[^}]*object-fit:\s*contain;/s);
    expect(existsSync(join(process.cwd(), titleArt))).toBe(true);
  });
});

describe('six-act world UI', () => {
  it('keeps player-visible typography above the compact readability floor', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const playerStyles = [
      tokens,
      source('apps/game-web/src/styles/layout.css'),
      source('apps/game-web/src/styles/components.css'),
      source('apps/game-web/src/styles/v3-theme.css'),
      source('apps/game-web/src/styles/v3-responsive.css'),
    ].join('\n');
    expect(tokens).toContain('--type-dialogue: clamp(1.0625rem, 1.12vw, 1.25rem);');
    expect(tokens).toContain('--type-action: clamp(0.9375rem, 0.98vw, 1.125rem);');
    expect(tokens).toContain('--type-meta: clamp(0.875rem, 0.88vw, 1rem);');
    expect(tokens).toMatch(/body\s*\{[^}]*font-size:\s*clamp\(1rem,\s*1vw,\s*1\.125rem\);/s);
    expect(playerStyles).not.toMatch(/font-size:\s*(?:10|11|12)px;/);
    expect(playerStyles).not.toMatch(/font-size:\s*clamp\((?:10|11|12)px,/);
    expect(playerStyles).not.toContain('font-size: 0.78em;');
    expect(playerStyles).not.toMatch(/font:\s*12px\//s);
  });

  it('uses the confirmed original, goal, journal and system bookmarks', () => {
    const tabs = source('apps/game-web/src/components/tab-rail.tsx');
    const app = source('apps/game-web/src/app.tsx');
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(tabs).toContain("label: '原文'");
    expect(tabs).toContain("label: '目标'");
    expect(tabs).toContain("label: '志册'");
    expect(tabs).toContain("label: '系统'");
    expect(tabs).not.toContain("label: '人物'");
    expect(tabs).not.toContain("label: '史页'");
    expect(drawers).toContain('function OriginalTextDrawer');
    expect(drawers).toContain('view.originalTextEntries');
    expect(drawers).toContain('entry.paragraphs.map');
    expect(drawers).toContain('entry.scopeNote');
    expect(drawers).not.toContain('<blockquote>{entry.excerpt}</blockquote>');
    expect(drawers).toContain('function JournalDrawer');
    expect(drawers).toContain("label: '典故志'");
    expect(drawers).toContain("label: '名物志'");
    expect(drawers).toContain('人物志');
    expect(drawers).toContain('亲历与幕记');
    expect(drawers).toContain('<HistoryJournal view={view} />');
    expect(drawers.indexOf('亲历与幕记')).toBeLessThan(
      drawers.indexOf('export function JournalDrawer'),
    );
    expect(drawers).toContain('view.journalEntries.filter');
    expect(drawers).toContain('relationship.portrait');
    expect(drawers).toContain('initialJournalSection(view)');
    expect(components).toMatch(
      /\.overlay-panel\s*\{[^}]*width:\s*clamp\(720px,\s*62vw,\s*960px\);/s,
    );
    expect(components).toMatch(
      /\.overlay-backdrop--drawer\s*\{[^}]*padding-block:\s*var\(--book-screen-top-reserve\)[^}]*var\(--book-screen-bottom-reserve\)/s,
    );
    expect(components).toMatch(
      /\.character-journal-card\s*\{[^}]*grid-template-columns:\s*minmax\(150px,\s*36%\)/s,
    );
    expect(app).toContain("page.kind === 'media' && page.role === 'act_intro'");
    expect(app).toContain('previousPageIds.current.size === 0');
  });

  it('mixes every scene and act introduction with a visible visual region', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const media = source('apps/game-web/src/components/campaign-media-page.tsx');
    const sceneVisual = source('apps/game-web/src/components/campaign-scene-visual.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(scene).toContain('<CampaignSceneVisual visual={props.page.visual}');
    expect(scene).toContain('className="scene-visual-region"');
    expect(media).toContain("props.page.role === 'act_intro'");
    expect(media).toContain('进入{props.page.actLabel}');
    expect(media).toContain('历史节点');
    expect(media).toContain('真实影响');
    expect(media).toContain('新幕局势');
    expect(media).not.toContain('prior.text');
    expect(sceneVisual).toContain("visual.kind === 'placeholder'");
    expect(sceneVisual).toContain('scene-visual-placeholder');
    expect(layout).toMatch(
      /\.campaign-media-spread \.book-toolbar\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread \.scene-title\s*\{[^}]*white-space:\s*nowrap;/s,
    );
  });

  it('turns the recap spread into a structured settlement and carry-over record', () => {
    const recap = source('apps/game-web/src/components/campaign-recap-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(recap).toContain('关键节点');
    expect(recap).toContain('亲卫所为');
    expect(recap).toContain('人物与补救');
    expect(recap).toContain('带入下一幕');
    expect(recap).toContain('item.actId === page.actId');
    expect(components).toContain('.recap-detail-grid');
    expect(components).toContain('.recap-detail-card');
  });
});

describe('six-act directory records', () => {
  it('keeps the record kind attached to directory delete confirmations', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const app = source('apps/game-web/src/app.tsx');
    const session = source('apps/game-web/src/use-act3-world-session.ts');
    expect(directory).toContain('onDelete({ kind: slot.kind, slotId: slot.slotId })');
    expect(app).toContain('useState<Act3WorldDeleteTarget | null>');
    expect(session).toContain("target.kind === 'old-world'");
    expect(session).toContain('deleteIncompatibleSlot(target.slotId)');
  });

  it('starts every new player record from the first act without a chapter shortcut', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const app = source('apps/game-web/src/app.tsx');
    const session = source('apps/game-web/src/use-act3-world-session.ts');
    const controller = source('apps/game-web/src/controller.ts');
    const runtime = source('packages/game-runtime/src/campaign-runtime.ts');
    expect(directory).not.toContain('从第三幕（两顾）开始');
    expect(directory).not.toContain('onStartFromAct3');
    expect(app).not.toContain('START_FROM_ACT3_ID');
    expect(session).not.toContain('initialActId');
    expect(controller).not.toContain('initialActId');
    expect(runtime).not.toContain('initialActId');
    expect(runtime).toContain('state: createCampaignWorldInitialState()');
  });
});

describe('six-act metric toolbar', () => {
  it('keeps the four orthogonal metrics visible immediately before pause', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const components = source('apps/game-web/src/styles/components.css');
    expect(scene).toContain('className="scene-toolbar-metrics"');
    expect(scene).toContain('view.metrics.map');
    expect(scene.indexOf('scene-toolbar-metrics')).toBeLessThan(
      scene.indexOf('toolbar-button--return'),
    );
    expect(scene).toContain('onOpenGoals');
    expect(layout).toContain('.scene-toolbar-actions');
    expect(components).toContain('.scene-toolbar-metric');
    expect(components).toMatch(
      /@media \(max-width: 900px\), \(orientation: portrait\)[^{]*\{[\s\S]*?\.scene-toolbar-metrics\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*auto\);/,
    );
  });
});

describe('six-act world UI projection', () => {
  it('uses one chapter heading hierarchy without repeated toolbar titles', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(directory.match(/<h1/g)).toHaveLength(1);
    expect(directory).toContain('<p className="chapter-number">第一幕至第六幕</p>');
    expect(directory).toContain('className="directory-toolbar"');
    expect(directory).not.toContain('正式世界模拟样例');
    expect(scene.match(/<h1/g)).toHaveLength(1);
    expect(scene).toContain('className="book-toolbar"');
    expect(scene).toContain('className="scene-heading"');
    expect(scene).toContain('{presentation.chapterLabel}');
    expect(scene).toContain('<strong>{people}</strong>');
    expect(scene).not.toContain('同行：{people}');
  });

  it('renders one continuous event log without a synthetic duplicate environment entry', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const autoScroll = source('apps/game-web/src/components/world-reading-auto-scroll.ts');
    expect(scene).toContain('splitPlayerWorldReadingEntries(');
    expect(scene).toContain('props.page.eventIds');
    expect(scene).not.toContain('paginateWorldEvents(readingEntries)');
    expect(scene).not.toContain('左页现场记录');
    expect(scene).toContain('右页连续的现场记录');
    expect(scene).toContain('events={readingEntries}');
    expect(scene).not.toContain('events={[]}');
    expect(scene).toContain('className="eyebrow scene-record-heading"');
    expect(scene).not.toContain('环境 ·');
    expect(scene).toContain('useLatestStoryAutoScroll(');
    expect(autoScroll).toContain('useLayoutEffect');
    expect(autoScroll).toContain('story.scrollTop = story.scrollHeight');
    expect(autoScroll).toContain('visibleBeatCount');
    expect(scene).not.toContain('eventPresentation');
    expect(scene).not.toContain('progressLabel(');
    expect(scene).not.toContain('currentObjective(');
    expect(scene).not.toContain('DUTY_LABELS');
    expect(scene).toContain('props.view.scenePresentation');
    expect(scene).toContain('event.lineKind');
    expect(scene).toContain('event.speakerName');
    expect(scene).toContain('event.speakerDelivery');
    expect(scene).toContain('scene-line__delivery');
  });
});

describe('six-act world UI evidence boundaries', () => {
  it('keeps system evidence outside the book and only exposes it in development', () => {
    const app = source('apps/game-web/src/app.tsx');
    const inspector = source('apps/game-web/src/components/world-development-inspector.tsx');
    const projection = source('packages/game-runtime/src/campaign-projection.ts');
    const components = source('apps/game-web/src/styles/components.css');
    expect(app).toContain('session.debugEnabled && session.view !== null');
    expect(app).toContain('diagnostic={session.lastAiDiagnostic}');
    expect(inspector).toContain("beat.kind === 'system'");
    expect(inspector).toContain('开发检查 · 系统记录');
    expect(inspector).toContain('最近一次 AI 拒绝');
    expect(inspector).toContain('修复后仍未通过');
    expect(projection).toContain("event.actionTag.endsWith('.public-evaluation')");
    expect(inspector).toContain('<details>');
    expect(inspector).not.toContain('<details open>');
    expect(components).toMatch(
      /\.development-evidence-inspector\s*\{[^}]*position:\s*fixed;[^}]*top:\s*var\(--book-screen-gap\);[^}]*right:\s*calc\(var\(--book-right-reserve\) \+ 4px\);/s,
    );
    expect(app).not.toContain('game-book-shell--debug');
    expect(components).not.toContain('.game-book-shell--debug');
    const drawerLayer = Number(
      components.match(/\.overlay-backdrop\s*\{[^}]*z-index:\s*(\d+);/s)?.[1] ?? 0,
    );
    const inspectorLayer = Number(
      components.match(/\.development-evidence-inspector\s*\{[^}]*z-index:\s*(\d+);/s)?.[1] ?? 0,
    );
    expect(drawerLayer).toBeGreaterThan(inspectorLayer);
  });

  it('consumes the final runtime presentation directly without UI label maps or bridge classes', () => {
    const app = source('apps/game-web/src/app.tsx');
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    expect(drawers).toContain('view.duties.map');
    expect(drawers).toContain('view.historyEntries.map');
    expect(app).not.toContain('DUTY_LABELS');
    expect(app).not.toContain('HISTORY_LABELS');
    expect(app).not.toContain('world-people-list');
    expect(app).not.toContain('world-person-card');
    expect(drawers).toContain('className="drawer-list"');
    expect(drawers).toContain('className="drawer-card"');
  });
});

describe('scene toolbar safe area', () => {
  it('keeps the scene content below the toolbar divider on tall viewports', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.scene-spread\s*\{[^}]*--scene-toolbar-safe-top:\s*clamp\(120px,\s*16vh,\s*260px\);[^}]*padding:\s*var\(--scene-toolbar-safe-top\)/s,
    );
  });
});

// The assertions intentionally audit the complete workbench CSS boundary in one place.
// eslint-disable-next-line max-lines-per-function
describe('third-act world UI style contract', () => {
  it('restores the accepted narrow sidebar and quiet paper text without fixed scenes', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const components = source('apps/game-web/src/styles/components.css');
    expect(scene).toContain('className="scene-sidebar"');
    expect(scene).not.toContain('scene-sidebar__position');
    expect(scene).not.toContain('scene-sidebar__progress');
    expect(scene).toContain('此刻所见');
    expect(scene).toContain('职责边界');
    expect(scene).not.toContain('眼下要紧');
    expect(scene).toContain('className="scene-workbench"');
    expect(scene).not.toContain('className="page-story-viewport page-story-viewport--left"');
    expect(scene).toContain('className="page-story-viewport page-story-viewport--right"');
    expect(scene).not.toContain('page-story page-story--left story-scroll');
    expect(scene).toContain('page-story page-story--right story-scroll');
    expect(layout).toMatch(
      /\.page-story-viewport\s*\{[^}]*min-height:\s*0;[^}]*overflow:\s*hidden;[^}]*padding-block:\s*clamp\(/s,
    );
    expect(layout).toMatch(/\.page-story\s*\{[^}]*height:\s*100%;/s);
    expect(layout).toMatch(/\.scene-sidebar\s*\{[^}]*overflow-y:\s*auto;/s);
    expect(layout).toMatch(/\.page-story--right\s*\{[^}]*overflow-y:\s*auto;/s);
    expect(layout).toMatch(
      /\.right-page--workbench\s*\{[^}]*grid-template-rows:\s*auto minmax\(72px,\s*1fr\) auto;/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench > \.action-dock\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    );
    expect(layout).not.toMatch(/\.scene-workbench \.story-scroll\s*\{[^}]*overflow-y:\s*hidden;/s);
    expect(layout).toMatch(
      /\.left-page--workbench\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*grid-template-rows:\s*minmax\(170px,\s*52%\) minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.scene-left-reading\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(components).toContain('.scene-sidebar__section');
    expect(components).toContain('.scene-line');
    expect(components).not.toContain('.scene-note');
    expect(components).not.toContain('.scene-event');
    expect(scene).not.toContain('张飞问你');
  });

  it('keeps free input while autonomous pacing replaces the former scene control', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const app = source('apps/game-web/src/app.tsx');
    const turner = source('apps/game-web/src/components/book-page-turner.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    const runtime = source('packages/game-runtime/src/campaign-projection.ts');
    const drawers = source('apps/game-web/src/components/book-drawers.tsx');
    expect(runtime).toContain("label: awaitingPlayerResponse ? '回应现场' : '直接介入'");
    expect(runtime).toContain('CAMPAIGN_AUTONOMOUS_DELAY_MS');
    expect(runtime).not.toContain('CAMPAIGN_PLAYER_RESPONSE_DELAY_MS');
    expect(scene).toContain('props.busyLabel');
    expect(app).toContain('正在判断谁会回应…');
    expect(app).toContain('在场人物正在回应…');
    expect(app).toContain('现场正在继续发展…');
    expect(drawers).toContain('relationship.attitude');
    expect(drawers).not.toContain('信任 {relationship.trust}/100');
    expect(scene).toContain('继续未完成节拍');
    expect(scene).toContain('重新尝试这一步');
    expect(scene).toContain('没有写入剧情');
    expect(scene).toContain('这不是剧情结束');
    expect(scene).toContain('status-message__title');
    expect(scene).toContain('status-message__retained');
    expect(scene).not.toContain('{message !== null && <p>{message}</p>}');
    expect(scene).toContain("view.completed ? 'status-message--success'");
    expect(scene).not.toContain('真实 AI 推演连续失败');
    expect(scene).not.toContain('重试推演');
    expect(turner).toContain('className="page-turner"');
    expect(scene).not.toContain('view.act.sceneIndex');
    expect(scene).not.toContain('view.act.sceneTotal');
    expect(scene).not.toContain('presentation.objectiveLabel');
    expect(scene).not.toContain('presentation.title');
    expect(scene).toContain('presentation.dutyLabel');
    expect(scene).not.toContain('props.view.action.latestFeedback');
    expect(scene).not.toContain('继续现场');
    expect(scene).not.toContain('className="scene-action-control"');
    expect(scene).not.toContain('props.view.choices');
    expect(scene).not.toContain('choice.checkpointId');
    expect(scene).not.toContain('onChoice');
    expect(scene).not.toContain('0/6');
    expect(app).not.toContain('view.action.canContinue');
    expect(app).not.toContain('session.continueScene()');
    expect(app).not.toContain('session.choose');
    expect(components).not.toContain('.intent-option');
    expect(components).not.toContain('.intent-options');
    expect(components).not.toContain('.scene-action-control');
  });

  it('puts explicit do and say modes to the left of the free-input field', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const components = source('apps/game-web/src/styles/components.css');
    expect(scene).toContain('className="input-mode-switch"');
    expect(scene).toContain("label: '做'");
    expect(scene).toContain("label: '说'");
    expect(scene).toContain('aria-pressed={props.inputMode === mode.value}');
    expect(scene.indexOf('<div className="input-mode-switch"')).toBeLessThan(
      scene.indexOf('<textarea'),
    );
    expect(components).toMatch(
      /\.intent-composer__input-row\s*\{[^}]*grid-template-columns:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(components).toContain(".input-mode-switch__button[aria-pressed='true']");
  });

  it('does not ship the deleted fixed-flow UI, styles, or mock adapter', () => {
    const removed = [
      'apps/game-web/src/components/scene-page.tsx',
      'apps/game-web/src/components/ai-dialogue.tsx',
      'apps/game-web/src/use-game-web-session.ts',
      'apps/game-web/src/styles/world-v3.css',
      'apps/game-web/src/ai/mock-ai-port.ts',
      'packages/chapter-content/src/first-slice/lines.ts',
      'packages/game-domain/src/first-slice/rules-act4.ts',
    ];
    expect(removed.filter((path) => existsSync(path))).toEqual([]);
  });

  it('keeps the two-page book and edge-bound bookmarks inside the viewport', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const main = source('apps/game-web/src/main.tsx');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const overlay = source('apps/game-web/src/components/overlay.tsx');
    expect(tokens).toMatch(
      /#root\s*{[^}]*height:\s*min\(100dvh,\s*100svh\);[^}]*overflow:\s*hidden;/s,
    );
    expect(tokens).toContain('--book-right-reserve:');
    expect(tokens).toContain('--book-tab-active-inset: 10px;');
    expect(tokens).toContain('--book-screen-top-reserve: clamp(20px, 2.3svh, 28px);');
    expect(tokens).toContain('--book-screen-bottom-reserve: clamp(54px, 6.5svh, 76px);');
    expect(tokens).toContain('--book-screen-left-reserve: clamp(22px, 1.5vw, 30px);');
    expect(tokens).toMatch(
      /#root\s*{[^}]*padding:[^}]*var\(--book-screen-top-reserve\)[^}]*var\(--book-right-reserve\)[^}]*var\(--book-screen-bottom-reserve\)[^}]*env\(safe-area-inset-bottom,[^}]*var\(--book-screen-left-reserve\)/s,
    );
    expect(layout).toMatch(
      /\.game-book-shell\s*{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*aspect-ratio:\s*auto;/s,
    );
    expect(layout).not.toMatch(/\.game-book-shell\s*{[^}]*aspect-ratio:\s*16\s*\/\s*9;/s);
    expect(layout).not.toMatch(/\.book-spread\s*{[^}]*aspect-ratio:\s*16\s*\/\s*9;/s);
    expect(layout).toMatch(/\.book-spread::after\s*{[^}]*top:\s*0;[^}]*bottom:\s*0;/s);
    expect(layout).toMatch(
      /\.scene-workbench,[^{]+\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toContain('.page-turner');
    expect(layout).toContain('.page-folio--left');
    expect(layout).toMatch(/\.book-tab-rail\s*{[^}]*left:\s*calc\(100% - 4px\);/s);
    expect(layout).toMatch(/\.book-tab-rail\s*{[^}]*width:\s*var\(--book-tab-width\);/s);
    expect(overlay).toContain('overlay-backdrop--${kind}');
    expect(theme).toMatch(
      /\.overlay-backdrop--drawer\s*{[^}]*padding-right:\s*calc\([^}]*var\(--book-right-reserve\)[^}]*var\(--book-tab-active-inset\)[^}]*\+ 4px[^}]*\);/s,
    );
    expect(tokens).toContain("font-family: 'LXGW Marker Gothic Bookmark';");
    expect(tokens).toContain("url('../assets/fonts/LXGWMarkerGothic-Bookmark.woff2')");
    expect(tokens).toContain('--font-bookmark:');
    expect(main).toContain("import './styles/v3-theme.css';");
    expect(main).toContain("import './styles/v3-responsive.css';");
    expect(theme).toContain('.intent-composer::before');
    expect(theme).toContain('.page-turn--next');
    expect(theme).toContain('.book-stage::before');
    expect(theme).toContain('.book-page-stack');
    expect(theme).toContain('.scene-visual-region');
    expect(theme).toContain('.book-tab-rail::before');
    expect(theme).toContain('--tab-paper-deep');
    expect(theme).toMatch(
      /\.book-tab\s*\{[^}]*font-family:\s*var\(--font-bookmark\);[^}]*font-weight:\s*400;[^}]*-webkit-text-stroke:\s*0\.4px currentColor;/s,
    );
  });

  it('keeps long scene records inside the fixed-height book instead of stretching it', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    const layout = source('apps/game-web/src/styles/layout.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    expect(tokens).toMatch(
      /#root\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);[^}]*height:\s*min\(100dvh,\s*100svh\);/s,
    );
    expect(layout).toMatch(/\.game-book-shell\s*\{[^}]*min-height:\s*0;/s);
    expect(layout).toMatch(/\.book-stage\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);/s);
    expect(layout).toMatch(/\.book-spread\s*\{[^}]*min-height:\s*0;/s);
    expect(responsive).toMatch(
      /\.scene-workbench\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(responsive).toContain(
      '.scene-spread--reading-left .scene-workbench .right-page--workbench',
    );
    expect(responsive).toContain('.campaign-media-spread--reading-left .campaign-media-reading');
    expect(responsive).toContain('.recap-spread--reading-left .recap-page--right');
    expect(source('apps/game-web/src/app.tsx')).toContain('moveWorldReadingPosition(');
    expect(source('apps/game-web/src/components/book-page-turner.tsx')).toContain(
      "singleSide === 'left' ? folio.left : folio.right",
    );
  });

  it('uses worn straight page edges without any stitched lines', () => {
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(theme).toContain('--hand-rule-horizontal:');
    expect(theme).toContain('--worn-page-edge-horizontal:');
    expect(theme).toContain('--worn-page-edge-vertical:');
    expect(theme).not.toContain('--hand-stitch');
    expect(theme).toMatch(/\.book-stitched-frame\s*\{[^}]*display:\s*none;/s);
    expect(theme).toMatch(
      /\.book-decorations::before\s*\{[^}]*var\(--worn-page-edge-horizontal\)[^}]*var\(--worn-page-edge-vertical\)/s,
    );
    expect(theme).toMatch(
      /\.slot-card,[^{]+\.completion-card\s*\{[^}]*border:\s*0;[^}]*box-shadow:[^}]*rgb\(174 115 62/s,
    );
    expect(theme).toMatch(
      /\.slot-card::before,[^{]+\.completion-card::before\s*\{[^}]*var\(--hand-rule-horizontal\)/s,
    );
    expect(theme).toMatch(
      /\.scene-visual-region,[^{]+\.campaign-media-visual\s*\{[^}]*border:\s*1px solid/s,
    );
    expect(theme).toMatch(
      /\.scene-visual-region\s*>\s*\.scene-visual-figure,[^{]+\.campaign-media-visual\s*>\s*\.scene-visual-figure\s*\{[^}]*border:\s*0;[^}]*box-shadow:\s*none;/s,
    );
  });

  it('uses one leather cover layer and a visibly thick player intervention card', () => {
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    const responsive = source('apps/game-web/src/styles/v3-responsive.css');
    const spreadStyle = theme.match(/\.book-spread\s*\{([^}]*)\}/s)?.[1] ?? '';
    const coverStyle = theme.match(/\.book-stage::before\s*\{([^}]*)\}/s)?.[1] ?? '';
    expect(spreadStyle).not.toContain('var(--book-edge-lake)');
    expect(spreadStyle).not.toContain('var(--book-edge-sunny)');
    expect(spreadStyle).not.toContain('var(--book-edge-coral)');
    expect(responsive).not.toContain('var(--book-edge-');
    expect(coverStyle).toContain('inset: -12px -10px -24px -14px;');
    expect(coverStyle).toMatch(/repeating-linear-gradient\(\s*45deg,/s);
    expect(coverStyle).toMatch(/repeating-linear-gradient\(\s*135deg,/s);
    expect(coverStyle).toContain('linear-gradient(145deg, #df985f, #cb744a 58%, #a85539)');
    expect(coverStyle).toContain(
      'background-blend-mode: multiply, screen, screen, multiply, soft-light, normal;',
    );
    expect(coverStyle).toContain('box-shadow:');
    expect(theme).toMatch(
      /\.intent-composer\s*\{[^}]*border:\s*2px solid[^}]*box-shadow:[^}]*3px 4px 0[^}]*7px 9px 0/s,
    );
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
      /\.scene-line__delivery\s*\{[^}]*font-size:\s*0\.86em;[^}]*font-weight:\s*400;/s,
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
