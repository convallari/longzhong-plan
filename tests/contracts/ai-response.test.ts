import { describe, expect, it } from 'vitest';

import {
  assertAiDialogueResponseMatchesRequest,
  assertAiIntentCandidateAllowed,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiDialogueStreamEvent,
  parseAiIntentCandidateRequest,
  parseAiIntentCandidateResponse,
} from '../../packages/contracts/src/index';

function validIntentRequest(): Record<string, unknown> {
  return {
    contractVersion: 1,
    requestId: 'request.intent.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-watch',
    speakerId: 'zhang-fei',
    playerText: '三将军是替主公不平，但主公既然下令，我们先守好门外。',
    allowedIntents: [
      {
        intentId: 'intent.zhangfei.restate-lord-order',
        label: '先守主公之令',
        description: '承认张飞的担忧，同时重申当前命令。',
      },
      {
        intentId: 'intent.zhangfei.redirect-to-guard-duty',
        label: '先把外围守好',
        description: '把不满转成具体守卫行动。',
      },
    ],
    visibleFacts: [
      {
        key: 'fact.act4.fire-threat-restrained-by-guanyu',
        value: true,
        disclosure: 'confirmed_result',
      },
    ],
  };
}

function validDialogueRequest(): Record<string, unknown> {
  return {
    contractVersion: 2,
    requestId: 'request.dialogue.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-duty',
    speakerId: 'zhang-fei',
    intentId: 'intent.zhangfei.restate-lord-order',
    visibleFacts: [
      {
        key: 'fact.act4.confirmed-zhangfei-intent',
        value: 'intent.zhangfei.restate-lord-order',
        disclosure: 'confirmed_result',
      },
    ],
    playerText: '三将军是替主公不平，但我们先守令。',
    maxCharacters: 160,
  };
}

function validDialogueResponse(): Record<string, unknown> {
  return {
    contractVersion: 2,
    requestId: 'request.dialogue.001',
    line: {
      speakerId: 'zhang-fei',
      text: '命令我听得见。且看你能不能把门外看住。',
      emotion: 'firm',
      citedFactIds: ['fact.act4.confirmed-zhangfei-intent'],
    },
  };
}

describe('AI intent candidate contract', () => {
  it('strictly parses a bounded request and allowed candidate', () => {
    const request = parseAiIntentCandidateRequest(validIntentRequest());
    const response = parseAiIntentCandidateResponse({
      contractVersion: 1,
      requestId: 'request.intent.001',
      candidateIntentId: 'intent.zhangfei.restate-lord-order',
      confidence: 'high',
    });

    expect(assertAiIntentCandidateAllowed(request, response).candidateIntentId).toBe(
      'intent.zhangfei.restate-lord-order',
    );
  });

  it('allows an explicit ambiguous result without inventing an intent', () => {
    const response = parseAiIntentCandidateResponse({
      contractVersion: 1,
      requestId: 'request.intent.001',
      candidateIntentId: null,
      confidence: 'low',
    });
    expect(response.candidateIntentId).toBeNull();
  });

  it('rejects unknown fields, duplicate facts, duplicate intents and oversized text', () => {
    expect(() =>
      parseAiIntentCandidateRequest({ ...validIntentRequest(), nextSceneId: 'ending' }),
    ).toThrow(/unknown fields/);

    const duplicateFacts = validIntentRequest();
    duplicateFacts.visibleFacts = [
      ...(duplicateFacts.visibleFacts as unknown[]),
      ...(duplicateFacts.visibleFacts as unknown[]),
    ];
    expect(() => parseAiIntentCandidateRequest(duplicateFacts)).toThrow(/duplicate/);

    const duplicateIntents = validIntentRequest();
    duplicateIntents.allowedIntents = [
      ...(duplicateIntents.allowedIntents as unknown[]),
      ...(duplicateIntents.allowedIntents as unknown[]),
    ];
    expect(() => parseAiIntentCandidateRequest(duplicateIntents)).toThrow(/duplicate/);

    expect(() =>
      parseAiIntentCandidateRequest({ ...validIntentRequest(), playerText: '长'.repeat(281) }),
    ).toThrow();
  });

  it('rejects request mismatches and candidates outside the local whitelist', () => {
    const request = parseAiIntentCandidateRequest(validIntentRequest());
    const wrongRequest = parseAiIntentCandidateResponse({
      contractVersion: 1,
      requestId: 'request.intent.other',
      candidateIntentId: 'intent.zhangfei.restate-lord-order',
      confidence: 'high',
    });
    expect(() => assertAiIntentCandidateAllowed(request, wrongRequest)).toThrow(/requestId/);

    const outside = parseAiIntentCandidateResponse({
      contractVersion: 1,
      requestId: 'request.intent.001',
      candidateIntentId: 'intent.zhangfei.promise-never-to-object',
      confidence: 'high',
    });
    expect(() => assertAiIntentCandidateAllowed(request, outside)).toThrow(/not allowed/);
  });
});

describe('AI dialogue expression contract', () => {
  it('strictly parses expression-only request and response', () => {
    const request = parseAiDialogueRequest(validDialogueRequest());
    const response = parseAiDialogueResponse(validDialogueResponse());
    expect(assertAiDialogueResponseMatchesRequest(request, response).line.text).toContain('门外');
  });

  it.each([
    ['metricEffects', { war_readiness: 100 }],
    ['nextSceneId', 'ending'],
    ['outcome', 'victory'],
    ['achievementId', 'all-knowing'],
  ])('rejects AI attempt to control %s', (field, payload) => {
    expect(() => parseAiDialogueResponse({ ...validDialogueResponse(), [field]: payload })).toThrow(
      /unknown fields/,
    );
  });

  it('rejects the wrong speaker, an unapproved citation and excessive output', () => {
    const request = parseAiDialogueRequest(validDialogueRequest());
    const wrongSpeaker = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: { ...(validDialogueResponse().line as object), speakerId: 'zhuge-liang' },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, wrongSpeaker)).toThrow(/speaker/);

    const hiddenCitation = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: {
        ...(validDialogueResponse().line as object),
        citedFactIds: ['fact.act4.private-counsel-completed'],
      },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, hiddenCitation)).toThrow(
      /visible facts/,
    );

    const oversized = parseAiDialogueResponse({
      ...validDialogueResponse(),
      line: { ...(validDialogueResponse().line as object), text: '长'.repeat(161) },
    });
    expect(() => assertAiDialogueResponseMatchesRequest(request, oversized)).toThrow(
      /maxCharacters/,
    );
  });

  it('strictly parses safe stream events and rejects unknown stream fields', () => {
    expect(
      parseAiDialogueStreamEvent({
        contractVersion: 2,
        type: 'text_delta',
        requestId: 'request.dialogue.001',
        text: '命令我听得见。',
      }).type,
    ).toBe('text_delta');

    expect(() =>
      parseAiDialogueStreamEvent({
        contractVersion: 2,
        type: 'text_delta',
        requestId: 'request.dialogue.001',
        text: '命令我听得见。',
        stateChange: true,
      }),
    ).toThrow(/unknown fields/);
  });
});
