import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8');
}

const DATA_PATH = 'apps/game-web/src/act-transition-cutscene-data.ts';
const COMPONENT_PATH = 'apps/game-web/src/components/act-transition-cutscene.tsx';
const STYLE_PATH = 'apps/game-web/src/styles/act-transition-cutscene.css';
const PUBLIC_ROOT = 'apps/game-web/public/assets/cutscenes';

function expectRuntimeAssets(completedAct: number): void {
  const folder = join(
    PUBLIC_ROOT,
    `act-${String(completedAct).padStart(2, '0')}-to-${String(completedAct + 1).padStart(2, '0')}`,
  );
  const staticPath = join(folder, 'static.png');
  const animationPath = join(folder, 'animation.gif');
  expect(existsSync(staticPath), staticPath).toBe(true);
  expect(existsSync(animationPath), animationPath).toBe(true);
  expect(statSync(staticPath).size).toBeGreaterThan(800_000);
  expect(statSync(animationPath).size).toBeGreaterThan(800_000);
  expect(existsSync(join(folder, 'static_4k.png'))).toBe(false);
  expect(existsSync(join(folder, 'animation_4k.gif'))).toBe(false);
}

describe('act transition cutscene contract', () => {
  it('maps exactly the five gaps between the six acts to stable runtime assets', () => {
    expect(existsSync(DATA_PATH)).toBe(true);
    const data = source(DATA_PATH);
    expect(data).toContain('ACT_TRANSITION_DURATION_MS = 5_000');
    expect(data.match(/assetId: 'transition\.animation/g)).toHaveLength(5);
    expect(data.match(/audioCue: 'transitionAct/g)).toHaveLength(5);
    for (let completedAct = 1; completedAct <= 5; completedAct += 1) {
      expect(data).toContain(
        `assetId: 'transition.animation.act${completedAct}-to-act${completedAct + 1}'`,
      );
      expect(data).toContain(`completedActOrdinal: ${completedAct}`);
      expect(data).toContain(`nextActOrdinal: ${completedAct + 1}`);
      expect(data).toContain(`audioCue: 'transitionAct${completedAct}ToAct${completedAct + 1}'`);
    }
    for (const rect of [
      '{ x: 1090, y: 237, width: 382, height: 164 }',
      '{ x: 1090, y: 237, width: 382, height: 164 }',
      '{ x: 1173, y: 229, width: 278, height: 209 }',
      '{ x: 1147, y: 229, width: 278, height: 209 }',
      '{ x: 1090, y: 237, width: 382, height: 164 }',
    ])
      expect(data).toContain(rect);
    expect(data).not.toContain('completedActOrdinal: 6');
  });

  it('ships only the recommended 1080p static and animation layers for each transition', () => {
    for (let completedAct = 1; completedAct <= 5; completedAct += 1)
      expectRuntimeAssets(completedAct);
  });

  it('composes the animation at its manifest coordinates and respects reduced motion', () => {
    expect(existsSync(COMPONENT_PATH)).toBe(true);
    const component = source(COMPONENT_PATH);
    expect(component).toContain('`0 0 ${cutscene.canvas.width} ${cutscene.canvas.height}`');
    expect(component).toContain("? '80 40 720 1000'");
    expect(component).toContain("? '760 20 1100 1040'");
    expect(component).toContain('href={cutscene.staticSrc}');
    expect(component).toContain('href={cutscene.animationSrc}');
    expect(component).toContain('x={cutscene.animationRect.x}');
    expect(component).toContain('y={cutscene.animationRect.y}');
    expect(component).toContain('usePrefersReducedMotion');
    expect(component).toContain('const showAnimation = !reducedMotion');
    expect(component).toContain('showAnimation={false}');
    expect(component).toContain('() => void onCompleteRef.current()');
    expect(component).toContain('ACT_TRANSITION_DURATION_MS');
    expect(component).toContain('window.clearTimeout(timeoutId)');
  });

  it('shows the cutscene before entering the next act and removes routine navigation', () => {
    const app = source('apps/game-web/src/app.tsx');
    expect(app).toContain('activeActTransition');
    expect(app).toContain('<ActTransitionCutscene');
    expect(app).toContain('setActiveActTransition(cutscene)');
    expect(app).toContain('session.playAudioCue(cutscene.audioCue)');
    expect(app).toContain('await session.enterNextAct()');
    expect(app).toContain('actOrdinal === activeActTransition.nextActOrdinal');
    expect(app).toContain('if (!entered) setActiveActTransition(null)');
    expect(app).toContain('{activeActTransition === null && (');
    expect(app.indexOf('setActiveActTransition(cutscene)')).toBeLessThan(
      app.indexOf('await session.enterNextAct()'),
    );
    expect(app.indexOf('session.playAudioCue(cutscene.audioCue)')).toBeLessThan(
      app.indexOf('setActiveActTransition(cutscene)'),
    );
  });

  it('keeps the transparent composition fitted in the book on desktop and single-page layouts', () => {
    expect(existsSync(STYLE_PATH)).toBe(true);
    const styles = source(STYLE_PATH);
    const main = source('apps/game-web/src/main.tsx');
    expect(styles).toMatch(
      /\.act-transition-cutscene__canvas\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*object-fit:\s*contain;/s,
    );
    expect(styles).toContain('@media (max-width: 900px), (orientation: portrait)');
    expect(styles).toContain('grid-template-rows: minmax(0, 1.47fr) minmax(0, 1fr)');
    expect(styles).toMatch(
      /\.act-transition-cutscene__canvas--portrait,[^{]+\.act-transition-cutscene__canvas--detail\s*\{[^}]*overflow:\s*hidden;/s,
    );
    expect(styles).toContain('@media (prefers-reduced-motion: reduce)');
    expect(main).toContain("import './styles/act-transition-cutscene.css';");
  });
});
