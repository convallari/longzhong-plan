import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  SIX_ACT_CAMPAIGN_MEDIA,
  campaignMediaForAct,
} from '../../packages/chapter-content/src/index';

const ACT_IDS = [
  'act1.xinye-trial',
  'act2.xushu-departure',
  'act3.two-visits',
  'act4.third-visit',
  'act5.new-command',
  'act6.bowang',
] as const;

function publicAssetPath(src: string): string {
  return resolve(process.cwd(), 'apps/game-web/public', src.replace(/^\//u, ''));
}

function jpegDimensions(path: string): { readonly width: number; readonly height: number } {
  const bytes = readFileSync(path);
  expect(bytes[0]).toBe(0xff);
  expect(bytes[1]).toBe(0xd8);
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    if (marker === undefined || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    const segmentLength = bytes.readUInt16BE(offset);
    if (
      [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
        marker,
      )
    ) {
      return {
        width: bytes.readUInt16BE(offset + 5),
        height: bytes.readUInt16BE(offset + 3),
      };
    }
    offset += segmentLength;
  }
  throw new TypeError(`JPEG dimensions missing for ${path}`);
}

describe('chapter campaign illustration coverage', () => {
  it('gives every act a distinct introduction, changing scene visual and recap illustration', () => {
    for (const actId of ACT_IDS) {
      const media = campaignMediaForAct(actId);
      const intro = media.filter(
        (item) => item.role === 'act_intro' && item.placement.kind === 'act_entry',
      );
      const recap = media.filter(
        (item) => item.role === 'act_recap' && item.placement.kind === 'act_recap',
      );
      const sceneChanges = media.filter(
        (item) =>
          item.role === 'story_illustration' &&
          (item.placement.kind === 'scene_entry' || item.placement.kind === 'attractor'),
      );

      expect(intro, `${actId} intro`).toHaveLength(1);
      expect(recap, `${actId} recap`).toHaveLength(1);
      expect(sceneChanges.length, `${actId} scene changes`).toBeGreaterThanOrEqual(2);
      expect(new Set([intro[0]!.mediaId, sceneChanges[0]!.mediaId, recap[0]!.mediaId]).size).toBe(
        3,
      );
    }

    expect(new Set(SIX_ACT_CAMPAIGN_MEDIA.map((item) => item.pageId)).size).toBe(
      SIX_ACT_CAMPAIGN_MEDIA.length,
    );
    expect(new Set(SIX_ACT_CAMPAIGN_MEDIA.map((item) => item.mediaId)).size).toBe(
      SIX_ACT_CAMPAIGN_MEDIA.length,
    );
  });

  it('keeps the fifth-act formation diagram while grounding it in a new field illustration', () => {
    const fieldCheck = campaignMediaForAct('act5.new-command').find(
      (item) => item.mediaId === 'map.act5.bowang-preparation',
    );

    expect(fieldCheck).toMatchObject({
      kind: 'strategy_map',
      placement: { kind: 'scene_entry', sceneId: 'scene.act5.inspect-field' },
      backdrop: {
        mediaId: 'art.act5.inspect-field',
        src: '/assets/art/lz_act05_inspect_field_v001.jpg',
        objectPosition: '50% 50%',
      },
    });
  });

  it('ships all 31 new runtime illustrations as consistent 10:3 JPEG assets', () => {
    const jpegSources = SIX_ACT_CAMPAIGN_MEDIA.flatMap((item) => {
      const ownSource = item.kind === 'image' && item.src.endsWith('.jpg') ? [item.src] : [];
      const backdropSource =
        item.kind === 'strategy_map' && item.backdrop?.src.endsWith('.jpg')
          ? [item.backdrop.src]
          : [];
      return [...ownSource, ...backdropSource];
    });

    expect(jpegSources).toHaveLength(31);
    expect(new Set(jpegSources).size).toBe(31);
    for (const src of jpegSources) {
      expect(jpegDimensions(publicAssetPath(src)), src).toEqual({ width: 3840, height: 1152 });
    }
  });
});
