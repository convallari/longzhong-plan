import { describe, expect, it } from 'vitest';

import { parseAiDialogueResponse } from '../../packages/contracts/src/index';

function validResponse(): Record<string, unknown> {
  return {
    contractVersion: 1,
    requestId: 'req_001',
    lines: [
      {
        speakerId: 'zhuge_liang',
        text: '能知所难，方可言所图。',
        emotion: 'firm',
      },
    ],
    transitionText: '山风掠过田垄，来客没有再追问。',
  };
}

describe('AI dialogue response contract', () => {
  it('accepts bounded dialogue-only output', () => {
    const response = parseAiDialogueResponse(validResponse());
    expect(response.lines[0]?.speakerId).toBe('zhuge_liang');
    expect(response.transitionText).toContain('山风');
  });

  it.each([
    ['metricEffects', { war_readiness: 100 }],
    ['nextSceneId', 'ending'],
    ['outcome', 'victory'],
    ['achievementId', 'all_knowing'],
  ])('rejects AI attempt to control %s', (field, payload) => {
    expect(() => parseAiDialogueResponse({ ...validResponse(), [field]: payload })).toThrow(
      /unknown fields/,
    );
  });

  it('rejects empty and oversized dialogue', () => {
    const empty = validResponse();
    empty.lines = [];
    expect(() => parseAiDialogueResponse(empty)).toThrow();

    const oversized = validResponse();
    oversized.lines = [{ speakerId: 'liu_bei', text: '长'.repeat(801), emotion: 'neutral' }];
    expect(() => parseAiDialogueResponse(oversized)).toThrow();
  });

  it('rejects unknown contract versions', () => {
    expect(() => parseAiDialogueResponse({ ...validResponse(), contractVersion: 2 })).toThrow(
      /Unsupported/,
    );
  });
});
