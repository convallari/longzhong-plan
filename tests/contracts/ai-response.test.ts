import { describe, expect, it } from 'vitest';

import {
  assertAiDialogueResponseMatchesRequest,
  assertAiInteractionCandidateAllowed,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiDialogueStreamEvent,
  parseAiInteractionCandidateRequest,
  parseAiInteractionCandidateResponse,
} from '../../packages/contracts/src/index';

function validCandidateRequest(): Record<string, unknown> {
  return {
    contractVersion: 2,
    requestId: 'request.interaction.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    playerText: '若我来自很久以后呢？',
    allowedCandidates: [
      {
        candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
        kind: 'expression',
        label: '坦白来自后世',
        description: '只记录声明，不授予未来知识。',
      },
      {
        candidateId: 'interaction-candidate.zhangfei.ask-worth-waiting',
        kind: 'question',
        label: '问等待是否值得',
        description: '提出当前允许的问题。',
      },
    ],
    visibleFacts: [{ key: 'fact.act4.no-fire', value: true, disclosure: 'confirmed_result' }],
  };
}

function validDialogueRequest(): Record<string, unknown> {
  return {
    contractVersion: 3,
    requestId: 'request.dialogue.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
    visibleFacts: [
      { key: 'fact.player.claimed-future-origin', value: true, disclosure: 'player_supplied' },
    ],
    playerText: '我来自很久以后。',
    maxCharacters: 160,
  };
}

function validDialogueResponse(): Record<string, unknown> {
  return {
    contractVersion: 3,
    requestId: 'request.dialogue.001',
    line: {
      speakerId: 'zhang-fei',
      text: '俺只记下这个怪说法，眼下还不信。',
      emotion: 'firm',
      citedFactIds: ['fact.player.claimed-future-origin'],
    },
  };
}

describe('AI interaction candidate contract', () => {
  it('accepts only a current locally declared expression, question, or action candidate', () => {
    const request = parseAiInteractionCandidateRequest(validCandidateRequest());
    const response = parseAiInteractionCandidateResponse({
      contractVersion: 2,
      requestId: 'request.interaction.001',
      candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
      confidence: 'high',
    });
    expect(assertAiInteractionCandidateAllowed(request, response).candidateId).toBe(
      'interaction-candidate.zhangfei.claim-future-origin',
    );
  });

  it('allows ambiguity without inventing an action', () => {
    expect(
      parseAiInteractionCandidateResponse({
        contractVersion: 2,
        requestId: 'request.interaction.001',
        candidateId: null,
        confidence: 'low',
      }).candidateId,
    ).toBeNull();
  });

  it('rejects unknown fields, duplicates, oversized text, and candidates outside the whitelist', () => {
    expect(() =>
      parseAiInteractionCandidateRequest({ ...validCandidateRequest(), effect: true }),
    ).toThrow(/unknown fields/);
    const duplicate = validCandidateRequest();
    duplicate.allowedCandidates = [
      ...(duplicate.allowedCandidates as unknown[]),
      ...(duplicate.allowedCandidates as unknown[]),
    ];
    expect(() => parseAiInteractionCandidateRequest(duplicate)).toThrow(/duplicate/);
    expect(() =>
      parseAiInteractionCandidateRequest({
        ...validCandidateRequest(),
        playerText: '长'.repeat(281),
      }),
    ).toThrow();
    const request = parseAiInteractionCandidateRequest(validCandidateRequest());
    const outside = parseAiInteractionCandidateResponse({
      contractVersion: 2,
      requestId: request.requestId,
      candidateId: 'interaction-candidate.zhangfei.promise-victory',
      confidence: 'high',
    });
    expect(() => assertAiInteractionCandidateAllowed(request, outside)).toThrow(/not allowed/);
  });
});

describe('AI dialogue expression contract', () => {
  it('keeps dialogue expression-only and bounded by visible facts', () => {
    const request = parseAiDialogueRequest(validDialogueRequest());
    const response = parseAiDialogueResponse(validDialogueResponse());
    expect(assertAiDialogueResponseMatchesRequest(request, response).line.text).toContain('不信');
    expect(() =>
      parseAiDialogueResponse({ ...validDialogueResponse(), nextSceneId: 'ending' }),
    ).toThrow(/unknown fields/);
  });

  it('rejects a wrong speaker, hidden citation, excessive text, and malformed stream', () => {
    const request = parseAiDialogueRequest(validDialogueRequest());
    const wrongSpeaker = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: { ...(validDialogueResponse().line as object), speakerId: 'zhuge-liang' },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, wrongSpeaker)).toThrow(/speaker/);
    const hidden = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: {
        ...(validDialogueResponse().line as object),
        citedFactIds: ['fact.future.bowang-result'],
      },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, hidden)).toThrow(/visible facts/);
    const oversized = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: { ...(validDialogueResponse().line as object), text: '长'.repeat(161) },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, oversized)).toThrow(
      /maxCharacters/,
    );
    expect(() =>
      parseAiDialogueStreamEvent({
        contractVersion: 3,
        type: 'text_delta',
        requestId: 'request.dialogue.001',
        text: '回应',
        stateChange: true,
      }),
    ).toThrow(/unknown fields/);
  });
});
