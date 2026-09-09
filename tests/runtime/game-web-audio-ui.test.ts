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
    expect(source).toContain('背景音乐量');
    expect(source).toContain('session.setMusicVolume');
  });

  it('uses the quieter wood response when a book drawer closes', () => {
    const source = readFileSync(resolve(process.cwd(), 'apps/game-web/src/app.tsx'), 'utf8');

    expect(source).toContain("session.playAudioCue('uiSecondary')");
  });

  it('gives journal browsing and record confirmation explicit paper feedback', () => {
    const app = readFileSync(resolve(process.cwd(), 'apps/game-web/src/app.tsx'), 'utf8');
    const journal = readFileSync(
      resolve(process.cwd(), 'apps/game-web/src/components/book-drawers.tsx'),
      'utf8',
    );
    const originalText = readFileSync(
      resolve(process.cwd(), 'apps/game-web/src/components/original-text-drawer.tsx'),
      'utf8',
    );
    const system = readFileSync(
      resolve(process.cwd(), 'apps/game-web/src/components/system-drawer.tsx'),
      'utf8',
    );

    expect(app).toContain('onAudioCue={session.playAudioCue}');
    expect(originalText).toContain("event.currentTarget.open ? 'uiPaperTab' : 'uiCancelSoft'");
    expect(journal).toContain("onAudioCue('uiPaperTab')");
    expect(system).toContain("session.playAudioCue('uiModalOpen')");
    expect(system).toContain("session.playAudioCue('uiCancelSoft')");
  });
});
