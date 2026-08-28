import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (filePath: string) => fs.readFileSync(path.join(root, filePath), 'utf8');

describe('growth feedback display', () => {
  it('projects committed metric evidence into one authored record-and-seal moment', () => {
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');
    const feedback = source('apps/game-web/src/components/growth-feedback.tsx');
    const styles = source('apps/game-web/src/styles/growth-feedback.css');

    expect(scene).toContain('<GrowthFeedbackMoment');
    expect(scene).toContain('latestEvidence.evidenceId === visibleDeltaId');
    expect(feedback).toContain('role="status"');
    expect(feedback).toContain('evidence.reason');
    expect(styles).toContain('@keyframes growth-paper-unfurl');
    expect(styles).toContain('@keyframes growth-seal-land');
    expect(styles).toContain('@keyframes growth-brush-draw');
  });

  it('keeps growth strictly in the read-only web presentation layer', () => {
    const feedback = source('apps/game-web/src/components/growth-feedback.tsx');
    const scene = source('apps/game-web/src/components/world-scene-page.tsx');

    for (const forbidden of [
      'fetch(',
      'WorldAiPort',
      'commitEvidence',
      'commitEvolution',
      'eventLog',
      'activeInteraction',
      'allowedActions',
      'visibleEvents',
    ]) {
      expect(feedback).not.toContain(forbidden);
    }
    expect(scene).not.toContain('growth_assessment');
  });

  it('keeps the result legible without spatial motion', () => {
    const styles = source('apps/game-web/src/styles/growth-feedback.css');

    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.growth-feedback-moment__paper[\s\S]*?animation:\s*none;/,
    );
    expect(styles).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.growth-feedback-moment__paper\s*\{[^}]*opacity:\s*1;/,
    );
  });

  it('reuses the same evidence language in the goal drawer and act recap', () => {
    const drawer = source('apps/game-web/src/components/book-drawers.tsx');
    const recap = source('apps/game-web/src/components/campaign-recap-page.tsx');

    expect(drawer).toContain('<GrowthEvidenceLedgerEntry');
    expect(drawer).toContain('recentMetricEvidence');
    expect(recap).toContain('本幕 {signedGrowthDelta(totalDelta)}');
    expect(recap).toContain('data-tone={totalDelta < 0');
  });
});
