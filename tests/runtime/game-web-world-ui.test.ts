import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

function drawerSource(): string {
  return `${source('apps/game-web/src/components/book-drawers.tsx')}\n${source('apps/game-web/src/components/original-text-drawer.tsx')}`;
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
  it('uses the confirmed original, goal, journal and system bookmarks', () => {
    const tabs = source('apps/game-web/src/components/tab-rail.tsx');
    const app = source('apps/game-web/src/app.tsx');
    const drawers = drawerSource();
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
    expect(drawers).toContain('journal-drawer journal-drawer--empty');
    expect(drawers).toContain('合上，去写第一笔');
    expect(drawers).toContain('进入第一幕后，亲眼见过的人物才会入志');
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
    expect(drawers).toContain('function journalIndexItems');
    expect(drawers).toContain('className="journal-entry-index"');
    expect(drawers).toContain("aria-current={selectedId === item.id ? 'page' : undefined}");
    expect(drawers).toContain('return <JournalEntryCard entry={selectedEntry} />');
    expect(drawers).toContain('<CharacterJournalCard relationship={selectedRelationship} />');
    expect(drawers).not.toContain('people-journal-grid');
    expect(components).toMatch(/\.overlay-panel--drawer\s*\{[^}]*justify-self:\s*stretch;/s);
    expect(components).toMatch(
      /\.overlay-backdrop--drawer\s*\{[^}]*padding:\s*var\(--book-screen-top-reserve\)\s+var\(--book-right-reserve\)[^}]*var\(--book-screen-left-reserve\);/s,
    );
    expect(components).toMatch(
      /\.journal-drawer\s*\{[^}]*grid-template-columns:\s*clamp\(208px,\s*15vw,\s*248px\)\s+minmax\(0,\s*1fr\)\s+52px\s+minmax\(0,\s*calc\(50%\s*-\s*26px\s*-\s*var\(--journal-section-rail\)\)\)\s+var\(--journal-section-rail\);/s,
    );
    expect(components).toMatch(
      /\.journal-entry-browser\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*grid-template-columns:\s*subgrid;/s,
    );
    expect(components).toMatch(
      /\.journal-entry-view\s*\{[^}]*overflow-y:\s*auto;[^}]*scroll-behavior:\s*auto;/s,
    );
    expect(components).toMatch(
      /\.character-journal-card,\s*\.codex-entry-card\s*\{[^}]*grid-template-columns:\s*subgrid;/s,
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
    expect(media).toContain('新幕局势');
    expect(media).not.toContain('历史节点');
    expect(media).not.toContain('真实影响');
    expect(media).not.toContain('prior.text');
    expect(sceneVisual).toContain("visual.kind === 'placeholder'");
    expect(sceneVisual).toContain('scene-visual-placeholder');
    expect(layout).toMatch(
      /\.campaign-media-spread \.book-toolbar\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(
      /\.campaign-media-spread \.scene-title\s*\{[^}]*max-width:\s*24ch;[^}]*white-space:\s*normal;/s,
    );
  });
});

describe('six-act system records', () => {
  it('keeps only current v8 records in system delete confirmations', () => {
    const records = source('apps/game-web/src/components/world-save-records.tsx');
    const types = source('apps/game-web/src/act3-world-session-types.ts');
    const system = source('apps/game-web/src/components/system-drawer.tsx');
    const session = source('apps/game-web/src/use-act3-world-session.ts');
    expect(records).toContain('onDelete({ kind: slot.kind, slotId: slot.slotId })');
    expect(system).toContain('useState<Act3WorldDeleteTarget | null>');
    expect(types).toContain("readonly kind: 'world-v8'");
    expect(types).not.toContain("'old-world'");
    expect(types).not.toContain("'legacy'");
    expect(session).not.toContain('deleteIncompatibleSlot');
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
      /\.scene-toolbar-metrics\s*\{[^}]*border:[^}]*background:[^}]*box-shadow:/s,
    );
    expect(components).toContain('.scene-toolbar-metric + .scene-toolbar-metric');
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
    expect(directory).toContain('<p className="chapter-number">刘备帐下 · 无名亲卫</p>');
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
    expect(scene).toContain('左页连续的现场记录');
    expect(scene).not.toContain('右页连续的现场记录');
    expect(scene).toContain('events={readingEntries}');
    expect(scene).not.toContain('events={[]}');
    expect(scene).toContain('className="eyebrow scene-record-heading"');
    expect(scene).not.toContain('环境 ·');
    expect(scene).toContain('useLatestStoryAutoScroll(');
    expect(autoScroll).toContain('useLayoutEffect');
    expect(autoScroll).toContain('story.current.scrollTop = story.current.scrollHeight');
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
  it('keeps development diagnostics out of the player application in every environment', () => {
    const app = source('apps/game-web/src/app.tsx');
    const projection = source('packages/game-runtime/src/campaign-projection.ts');
    expect(projection).toContain("event.actionTag.endsWith('.public-evaluation')");
    expect(app).not.toContain('WorldDevelopmentInspector');
    expect(app).not.toContain('DevelopmentEvidence');
    expect(app).not.toContain('session.debugEnabled');
    expect(app).not.toContain('session.lastAiDiagnostic');
    expect(
      existsSync(
        join(process.cwd(), 'apps/game-web/src/components/world-development-inspector.tsx'),
      ),
    ).toBe(false);
    expect(app).not.toContain('game-book-shell--debug');
  });

  it('uses book language while restoring the last valid scene', () => {
    const app = source('apps/game-web/src/app.tsx');
    expect(app).toContain('正在翻到上次停下的地方。');
    expect(app).not.toContain('世界修订');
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
  it('anchors the toolbar divider above scene media across viewport heights', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toMatch(
      /\.scene-spread\s*\{[^}]*--scene-toolbar-safe-top:\s*clamp\(110px,\s*14vh,\s*220px\);[^}]*padding:\s*var\(--scene-toolbar-safe-top\)/s,
    );
    expect(layout).toMatch(
      /\.scene-spread > \.book-toolbar\s*\{[^}]*top:\s*clamp\(24px,\s*3\.3%,\s*44px\);[^}]*bottom:\s*calc\(100% - var\(--scene-toolbar-safe-top\) \+ 12px\);[^}]*height:\s*auto;/s,
    );
    expect(layout).toMatch(
      /@media\s*\(max-width:\s*900px\),\s*\(orientation:\s*portrait\)[\s\S]*?\.scene-spread > \.book-toolbar\s*\{[^}]*bottom:\s*auto;/s,
    );
  });
});

// The assertions intentionally audit the complete workbench CSS boundary in one place.
// eslint-disable-next-line max-lines-per-function
describe('third-act world UI style contract', () => {
  it('keeps the live record left and groups current facts directly above intervention at lower right', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const components = source('apps/game-web/src/styles/components.css');
    expect(scene).toContain('className="scene-sidebar"');
    expect(scene).toContain('className="scene-sidebar__facts"');
    expect(scene).not.toContain('scene-sidebar__position');
    expect(scene).not.toContain('scene-sidebar__progress');
    expect(scene).toContain('此刻所见');
    expect(scene).toContain('职责边界');
    expect(scene).not.toContain('眼下要紧');
    expect(scene).toContain('className="scene-workbench"');
    expect(scene).toContain('className="left-page left-page--workbench scene-record-page"');
    expect(scene).toContain('className="right-page right-page--workbench scene-action-page"');
    expect(scene).toContain('className="scene-current"');
    expect(scene).toContain('<CampaignSceneVisual visual={props.page.visual} background />');
    expect(scene).toContain('className="page-story-viewport page-story-viewport--left"');
    expect(scene).not.toContain('className="page-story-viewport page-story-viewport--right"');
    expect(scene).toContain('page-story page-story--left story-scroll');
    expect(scene).not.toContain('page-story page-story--right story-scroll');
    expect(scene.indexOf('scene-visual-region')).toBeLessThan(
      scene.indexOf('scene-record-heading'),
    );
    expect(scene.indexOf('scene-record-heading')).toBeLessThan(scene.indexOf('scene-current'));
    expect(scene.indexOf('scene-current')).toBeLessThan(scene.indexOf('className="action-dock"'));
    expect(layout).toMatch(
      /\.page-story-viewport\s*\{[^}]*min-height:\s*0;[^}]*overflow:\s*hidden;[^}]*padding-block:\s*clamp\(/s,
    );
    expect(layout).toMatch(/\.page-story\s*\{[^}]*height:\s*100%;/s);
    expect(layout).toMatch(/\.scene-sidebar\s*\{[^}]*overflow-y:\s*auto;/s);
    expect(layout).toMatch(/\.page-story--left\s*\{[^}]*overflow-y:\s*auto;/s);
    expect(layout).toMatch(
      /\.right-page--workbench\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\) auto auto;/s,
    );
    expect(layout).toMatch(
      /\.scene-current\s*\{[^}]*align-self:\s*end;[^}]*width:\s*fit-content;[^}]*max-width:\s*min\(100%,\s*34rem\);[^}]*grid-row:\s*2;[^}]*justify-self:\s*end;/s,
    );
    expect(layout).toMatch(
      /\.right-page--workbench > \.action-dock\s*\{[^}]*grid-row:\s*3;[^}]*max-height:\s*none;[^}]*overflow:\s*visible;/s,
    );
    expect(layout).not.toMatch(/\.scene-workbench \.story-scroll\s*\{[^}]*overflow-y:\s*hidden;/s);
    expect(layout).toMatch(
      /\.left-page--workbench\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);[^}]*grid-template-rows:\s*auto minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toContain('.scene-current__body');
    expect(components).toContain('.scene-sidebar__section');
    expect(components).toMatch(
      /\.scene-sidebar__facts\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s,
    );
    expect(components).toMatch(
      /\.scene-visual-placeholder figcaption,[^{]+\.scene-visual-figure--strategy figcaption\s*\{[^}]*position:\s*static;[^}]*border-top:/s,
    );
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
    expect(scene).toContain('data-player-intent-input');
    expect(app).not.toContain('data-player-intent-input');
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
    expect(scene).toContain('status-message--${tone}');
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
    expect(scene).toContain('className="intent-composer__legend"');
    expect(scene).toContain('当前选择 · {selectedMode.hint}');
    expect(scene).not.toContain('<span>{mode.hint}</span>');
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
      /\.overlay-backdrop--drawer\s*{[^}]*padding-right:\s*var\(--book-right-reserve\);/s,
    );
    expect(tokens).toContain("font-family: 'LXGW Marker Gothic Bookmark';");
    expect(tokens).toContain("url('../assets/fonts/LXGWMarkerGothic-Bookmark.woff2')");
    expect(tokens).toContain('--font-bookmark:');
    expect(tokens).toContain('--paper-fiber:');
    expect(tokens).toContain('--paper-float-shadow:');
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
      /\.scene-spread--single-interaction \.scene-workbench\s*\{[^}]*grid-template-rows:\s*minmax\(140px,\s*1fr\) auto;/s,
    );
    expect(responsive).toContain(
      '.scene-spread--single-interaction .scene-workbench .left-page--workbench',
    );
    expect(responsive).toContain(
      '.scene-spread--single-interaction .scene-workbench .right-page--workbench',
    );
    expect(responsive).toContain('.campaign-media-spread--reading-left .campaign-media-reading');
    expect(responsive).toContain('.recap-spread--reading-left .recap-page--right');
    expect(source('apps/game-web/src/app.tsx')).toContain('sceneSingleLeaf');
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
