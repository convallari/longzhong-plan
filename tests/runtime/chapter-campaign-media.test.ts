import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { campaignMediaForAct } from '../../packages/chapter-content/src/index';

const BOWANG_ENVIRONMENT_FILE = resolve(
  process.cwd(),
  'apps/game-web/public/assets/art/lz_act06_bowang_environment_v001.png',
);

const BAMEN_FORMATION_FILE = resolve(
  process.cwd(),
  'apps/game-web/public/assets/art/lz_act01_bamen_formation_v001.png',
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
  it('shows the intact eight-gate formation before the first-act solution is confirmed', () => {
    const actMedia = campaignMediaForAct('act1.xinye-trial');
    const formation = actMedia.find((item) => item.mediaId === 'art.act1.bamen-formation');

    expect(actMedia.map((item) => item.mediaId)).toEqual([
      'art.chapter.newye.establishing',
      'art.act1.bamen-formation',
      'art.act1.zhaoyun-break-formation',
    ]);
    expect(formation).toMatchObject({
      pageId: 'media-page.act1.bamen-formation',
      kind: 'image',
      layout: 'wide-10-3',
      placement: {
        kind: 'scene_entry',
        sceneId: 'scene.act1.verify-formation',
      },
      src: '/assets/art/lz_act01_bamen_formation_v001.png',
      alt: '曹军八面营垒相互扣合，轻兵、小旗与中央主阵层次分明',
      caption: '阵形闭合如环，细部正在变动；眼下更重要的是先把所见核实清楚。',
      narrative: [
        '曹军阵脚严整，八面营垒彼此照应。轻兵与小旗偶有调动，中央主阵、车辙与营门却没有跟着变化。',
        '这只是可供核验的现场，不等于已经找到破阵办法。',
      ],
      objectPosition: '50% 50%',
    });
    expect(pngDimensions(BAMEN_FORMATION_FILE)).toEqual({ width: 3840, height: 1152 });
  });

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
