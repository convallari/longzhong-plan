import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('third-act world UI', () => {
  it('uses one chapter heading hierarchy without repeated toolbar titles', () => {
    const directory = source('apps/game-web/src/components/world-chapter-directory.tsx');
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(directory.match(/<h1/g)).toHaveLength(1);
    expect(directory).toContain('<p className="chapter-number">第三幕</p>');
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
    expect(scene).toContain('paginateWorldEvents(props.view.events)');
    expect(scene).toContain('左页现场记录');
    expect(scene).toContain('右页续写的现场记录');
    expect(scene).not.toContain('环境 ·');
    expect(scene).not.toContain('scrollTo');
    expect(scene).not.toContain('scrollHeight');
    expect(scene).not.toContain('eventPresentation');
    expect(scene).not.toContain('progressLabel(');
    expect(scene).not.toContain('currentObjective(');
    expect(scene).not.toContain('DUTY_LABELS');
    expect(scene).toContain('props.view.scenePresentation');
    expect(scene).toContain('event.lineKind');
    expect(scene).toContain('event.speakerName');
  });

  it('consumes the final runtime presentation directly without UI label maps or bridge classes', () => {
    const app = source('apps/game-web/src/app.tsx');
    expect(app).toContain('view.duties.map');
    expect(app).toContain('view.historyEntries.map');
    expect(app).not.toContain('DUTY_LABELS');
    expect(app).not.toContain('HISTORY_LABELS');
    expect(app).not.toContain('world-people-list');
    expect(app).not.toContain('world-person-card');
    expect(app).toContain('className="drawer-list"');
    expect(app).toContain('className="drawer-card"');
  });
});

describe('third-act world UI style contract', () => {
  it('restores the accepted narrow sidebar and quiet paper text without fixed scenes', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const layout = source('apps/game-web/src/styles/layout.css');
    const components = source('apps/game-web/src/styles/components.css');
    expect(scene).toContain('className="scene-sidebar"');
    expect(scene).toContain('scene-sidebar__position');
    expect(scene).toContain('此刻所见');
    expect(scene).toContain('手上职责');
    expect(scene).toContain('className="scene-workbench"');
    expect(scene).toContain('page-story page-story--left story-scroll');
    expect(scene).toContain('page-story page-story--right story-scroll');
    expect(layout).toMatch(
      /\.left-page--workbench\s*\{[^}]*grid-template-columns:\s*minmax\(150px,\s*42%\) minmax\(0,\s*1fr\);/s,
    );
    expect(components).toContain('.scene-sidebar__section');
    expect(components).toContain('.scene-line');
    expect(components).not.toContain('.scene-note');
    expect(components).not.toContain('.scene-event');
    expect(scene).not.toContain('张飞问你');
  });

  it('keeps immediate progression and free input as the only narrative actions', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const runtime = source('packages/game-runtime/src/world-runtime.ts');
    expect(runtime).toContain("continueLabel: '继续剧情'");
    expect(runtime).toContain("label: '直接介入'");
    expect(runtime).toContain("submitLabel: '介入现场'");
    expect(scene).toContain('正在接续刚才发生的事…');
    expect(scene).toContain('className="page-turner"');
    expect(scene).not.toContain('固定选项');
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
    expect(tokens).toMatch(/#root\s*{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden;/s);
    expect(layout).toMatch(/\.book-spread::after\s*{[^}]*top:\s*0;[^}]*bottom:\s*0;/s);
    expect(layout).toMatch(
      /\.scene-workbench,[^{]+\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toContain('.page-turner');
    expect(layout).toContain('.page-folio--left');
    expect(layout).toMatch(/\.book-tab-rail\s*{[^}]*left:\s*calc\(100% - 2px\);/s);
    expect(main).toContain("import './styles/v3-theme.css';");
    expect(main).toContain("import './styles/v3-responsive.css';");
    expect(theme).toContain('.intent-composer::before');
    expect(theme).toContain('.page-turn--next');
  });
});

describe('third-act reading affordances', () => {
  it('makes dialogue and narration visually distinct', () => {
    const components = source('apps/game-web/src/styles/components.css');
    expect(components).toMatch(/\.scene-line--dialogue\s*\{[^}]*border-left:[^}]*var\(--coral\)/s);
    expect(components).toMatch(
      /\.scene-line--narration\s*\{[^}]*border-left:[^}]*background:[^}]*font-family:\s*var\(--font-literary\)/s,
    );
  });

  it('uses the tilted highlighted V3 chapter label', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const theme = source('apps/game-web/src/styles/v3-theme.css');
    expect(scene).toContain('className="scene-chapter-label"');
    expect(theme).toMatch(
      /\.scene-heading \.scene-chapter-label\s*\{[^}]*background:[^}]*transform:\s*rotate\(/s,
    );
  });

  it('wires previous and next page buttons to actual reading spreads', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(scene).toContain('paginateWorldEvents(props.view.events)');
    expect(scene).toContain('disabled={!canPrevious}');
    expect(scene).toContain('disabled={!canNext}');
    expect(scene).toContain('onClick={onPrevious}');
    expect(scene).toContain('onClick={onNext}');
    expect(scene).not.toContain('type="button" disabled>');
  });
});
