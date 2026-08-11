import { describe, expect, it } from 'vitest';

import { checkImports, resolveTarget } from '../../tools/check-boundaries.mjs';

describe('architecture boundary workspace imports', () => {
  it('resolves bare workspace package imports to their repository paths', () => {
    const workspaces = new Map([['@longzhong/game-domain', 'packages/game-domain']]);

    expect(
      resolveTarget('C:/workspace/apps/game-web/src/main.ts', '@longzhong/game-domain', workspaces),
    ).toContain('/packages/game-domain');
  });

  it('rejects a test-fixture import from the production player app', () => {
    const workspaces = new Map();
    const errors = checkImports(
      'apps/game-web/src/main.ts',
      'C:/workspace/apps/game-web/src/main.ts',
      "import '../../../tests/test-fixtures/world';",
      { forbiddenProductionImports: ['apps/dev-studio', '/tests/', 'test-fixtures'] },
      workspaces,
    );

    expect(errors).toEqual([
      "apps/game-web/src/main.ts: production UI imports forbidden target '../../../tests/test-fixtures/world'",
    ]);
  });
});
