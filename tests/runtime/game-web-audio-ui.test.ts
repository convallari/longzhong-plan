import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

describe('game web audio controls', () => {
  it('offers an explicit sound check instead of making the player guess whether audio works', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'apps/game-web/src/components/system-drawer.tsx'),
      'utf8',
    );

    expect(source).toContain('试听效果音');
    expect(source).toContain("session.playAudioCue('commandConfirmed')");
  });

  it('uses the quieter wood response when a book drawer closes', () => {
    const source = readFileSync(resolve(process.cwd(), 'apps/game-web/src/app.tsx'), 'utf8');

    expect(source).toContain("session.playAudioCue('uiSecondary')");
  });
});
