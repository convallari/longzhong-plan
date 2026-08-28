import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { campaignMediaForAct } from '../../packages/chapter-content/src/index';

const BOWANG_ENVIRONMENT_FILE = resolve(
  process.cwd(),
  'apps/game-web/public/assets/art/lz_act06_bowang_environment_v001.png',
);

const BOWANG_DEPLOYMENT_FILE = resolve(
  process.cwd(),
  'apps/game-web/public/assets/art/lz_act05_bowang_deployment_v001.png',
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
  it('keeps the field-check diagram and reveals the fifth-act formation after deployment', () => {
    const actMedia = campaignMediaForAct('act5.new-command');
    const fieldCheck = actMedia.find((item) => item.mediaId === 'map.act5.bowang-preparation');
    const deployment = actMedia.find((item) => item.mediaId === 'art.act5.bowang-deployment');

    expect(actMedia.map((item) => item.mediaId)).toEqual([
      'art.chapter.newye.establishing',
      'map.act5.bowang-preparation',
      'art.act5.bowang-deployment',
    ]);
    expect(fieldCheck).toMatchObject({
      kind: 'strategy_map',
      placement: { kind: 'scene_entry', sceneId: 'scene.act5.inspect-field' },
    });
    expect(deployment).toMatchObject({
      pageId: 'media-page.act5.bowang-deployment',
      kind: 'image',
      layout: 'wide-10-3',
      placement: {
        kind: 'attractor',
        attractorId: 'attractor.act5.kongming-deploys-bowang',
      },
      src: '/assets/art/lz_act05_bowang_deployment_v001.png',
      alt: '博望坡战前部署俯瞰：主路诱敌队、两翼伏兵、信号位、引火物与撤路彼此照应',
      caption: '军令已经落到地形与人手：诱敌、伏击、引火、信号与撤路各有承接。',
      narrative: [
        '博望部署已经成形，但阵图只说明职责如何相接；引火物、风向、信号和撤路仍要在出战前逐项核验。',
        '真正的战果尚未发生，任何一处失真都可能把风险传给别处。',
      ],
      objectPosition: '50% 50%',
    });
    expect(pngDimensions(BOWANG_DEPLOYMENT_FILE)).toEqual({ width: 3840, height: 1152 });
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
