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
    expect(directory).not.toContain('directory-toolbar');
    expect(directory).not.toContain('正式世界模拟样例');
    expect(scene.match(/<h1/g)).toHaveLength(1);
    expect(scene).toContain('<p>第三幕 · 两顾空山</p>');
    expect(scene).toContain('在场：{people}');
    expect(scene).not.toContain('同行：{people}');
  });

  it('renders one continuous event log without a synthetic duplicate environment entry', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(scene).toContain('splitEvents(view.events)');
    expect(scene).toContain('较早的现场记录');
    expect(scene).toContain('最近的现场记录');
    expect(scene).not.toContain('环境 ·');
    expect(scene).not.toContain('scrollTo');
    expect(scene).not.toContain('scrollHeight');
  });

  it('keeps immediate progression and free input as the only narrative actions', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    expect(scene).toContain('继续剧情');
    expect(scene).toContain('说话或行动');
    expect(scene).toContain('正在接续刚才发生的事…');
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
    expect(tokens).toMatch(/#root\s*{[^}]*height:\s*100dvh;[^}]*overflow:\s*hidden;/s);
    expect(layout).toMatch(/\.book-spread::after\s*{[^}]*top:\s*0;[^}]*bottom:\s*0;/s);
    expect(layout).toMatch(
      /\.scene-pages\s*{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(0,\s*1fr\);/s,
    );
    expect(layout).toMatch(/\.book-tab-rail\s*{[^}]*left:\s*calc\(100% - 2px\);/s);
  });
});
