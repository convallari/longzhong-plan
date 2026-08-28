import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { campaignMediaForAct } from '../../packages/chapter-content/src/index';

const BOWANG_ENVIRONMENT_FILE = resolve(
  process.cwd(),
  'apps/game-web/public/assets/art/lz_act06_bowang_environment_v001.png',
);

function pngDimensions(path: string): { readonly width: number; readonly height: number } {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

describe('chapter campaign illustration coverage', () => {
  it('uses a complete 10:3 pre-battle illustration for the sixth-act introduction', () => {
    const intro = campaignMediaForAct('act6.bowang').find((item) => item.role === 'act_intro');

    expect(intro).toMatchObject({
      pageId: 'media-page.act6.bowang-march',
      mediaId: 'art.act6.bowang.environment',
      kind: 'image',
      layout: 'wide-10-3',
      src: '/assets/art/lz_act06_bowang_environment_v001.png',
    });
    expect(pngDimensions(BOWANG_ENVIRONMENT_FILE)).toEqual({ width: 3840, height: 1152 });
  });
});
