import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

describe('game-web confirmed C visual direction', () => {
  it('keeps C as the only current product and token baseline', () => {
    const truth = source('docs/product/SOURCE_OF_TRUTH.md');
    const tokens = source('docs/design/UI_VISUAL_TOKENS_V2.md');
    expect(truth).toContain('C“明朗绘册”');
    expect(truth).toContain('A“清朗册页”已撤销为历史对照');
    expect(tokens).toContain('可复现原型');
    expect(tokens).toContain('chapter-opening');
    expect(tokens).toContain('direction=c');
  });

  it('uses the confirmed coral action and warm illustrated-book palette', () => {
    const tokens = source('apps/game-web/src/styles/tokens.css');
    expect(tokens).toMatch(/--action:\s*#e7694f/);
    expect(tokens).toMatch(/--paper:\s*#fffdf5/);
    expect(tokens).toMatch(/--sunny:\s*#f3b942/);
    expect(tokens).toMatch(/--leaf:\s*#80aa5c/);
    expect(tokens).toMatch(/--lake:\s*#66aeba/);
  });

  it('keeps C book edges, bookmarks, and full-spread opening structure', () => {
    const layout = source('apps/game-web/src/styles/layout.css');
    expect(layout).toContain('-9px 8px 0 #75a6b0');
    expect(layout).toContain('-14px 13px 0 #efb34a');
    expect(layout).toContain('9px 10px 0 #df785d');
    expect(layout).toMatch(/\.scene-spread--opening::after\s*{\s*display:\s*none;/);
    expect(layout).toContain('.book-tab-rail');
  });

  it('keeps the single opening action coral when hovered', () => {
    const components = source('apps/game-web/src/styles/components.css');
    expect(components).toMatch(
      /\.choice-button--primary:hover\s*{[^}]*background:\s*linear-gradient\([^}]*#d95747/s,
    );
  });
});
