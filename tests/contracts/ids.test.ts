import { describe, expect, it } from 'vitest';

import { parseStableId, stableId } from '../../packages/contracts/src/index';

describe('stable IDs', () => {
  it('accepts durable lowercase identifiers', () => {
    expect(stableId.scene('longzhong.act_01.scene-02')).toBe('longzhong.act_01.scene-02');
    expect(stableId.asset('asset.act4.third-visit-establishing')).toBe(
      'asset.act4.third-visit-establishing',
    );
  });

  it.each(['LZ_scene', '隆中对', 'scene 1', '../scene', '1_scene'])(
    'rejects unstable ID %s',
    (id) => {
      expect(() => parseStableId(id, 'id')).toThrow();
    },
  );
});
