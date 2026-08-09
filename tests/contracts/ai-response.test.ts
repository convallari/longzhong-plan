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
import { TEST_AI_SPEAKER_CONTEXT, testAiFact } from '../ai-fixtures';

function validCandidateRequest(): Record<string, unknown> {
  return {
    contractVersion: 3,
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
    visibleFacts: [testAiFact('fact.act4.no-fire', true, 'confirmed_result', '草庐没有起火。')],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
  };
}

function validDialogueRequest(): Record<string, unknown> {
  return {
    contractVersion: 6,
    requestId: 'request.dialogue.001',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    turnKind: 'confirmed_action',
    candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
    visibleFacts: [
      testAiFact(
        'fact.player.claimed-future-origin',
        true,
        'player_supplied',
        '这名亲卫声称来自后世，但尚无证据。',
      ),
    ],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
    playerText: '我来自很久以后。',
    maxCharacters: 160,
  };
}

function validDialogueResponse(): Record<string, unknown> {
  return {
    contractVersion: 6,
    requestId: 'request.dialogue.001',
    line: {
      speakerId: 'zhang-fei',
      text: '俺只记下这个怪说法，眼下还不信。',
      emotion: 'firm',
      citedFactIds: ['fact.player.claimed-future-origin'],
    },
    observableReaction: '张飞盯了你片刻，抱臂往山道旁让开半步。',
    transitionText: '山风掠过拴马处，他仍等着看你接下来怎样做。',
  };
}

describe('AI interaction candidate contract', () => {
  it('accepts only a current locally declared expression, question, or action candidate', () => {
    const request = parseAiInteractionCandidateRequest(validCandidateRequest());
    const response = parseAiInteractionCandidateResponse({
      contractVersion: 3,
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
        contractVersion: 3,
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
      contractVersion: 3,
      requestId: request.requestId,
      candidateId: 'interaction-candidate.zhangfei.promise-victory',
      confidence: 'high',
    });
    expect(() => assertAiInteractionCandidateAllowed(request, outside)).toThrow(/not allowed/);
  });
});

describe('AI dialogue expression contract', () => {
  it('keeps the generated turn expression-only and bounded by visible facts', () => {
    const request = parseAiDialogueRequest(validDialogueRequest());
    const response = parseAiDialogueResponse(validDialogueResponse());
    expect(assertAiDialogueResponseMatchesRequest(request, response).line.text).toContain('不信');
    expect(response.observableReaction).toContain('张飞');
    expect(response.transitionText).toContain('山风');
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
      parseAiDialogueResponse({
        ...validDialogueResponse(),
        observableReaction: '长'.repeat(161),
      }),
    ).toThrow();
    expect(() =>
      parseAiDialogueStreamEvent({
        contractVersion: 6,
        type: 'text_delta',
        requestId: 'request.dialogue.001',
        text: '回应',
        stateChange: true,
      }),
    ).toThrow(/unknown fields/);
  });

  it('accepts a bounded idle turn without pretending the player spoke', () => {
    const ambient = parseAiDialogueRequest({
      ...validDialogueRequest(),
      requestId: 'request.dialogue.idle.001',
      turnKind: 'ambient_idle',
      candidateId: 'interaction-candidate.ambient.zhangfei-awaits-answer',
      playerText: undefined,
    });
    expect(ambient.turnKind).toBe('ambient_idle');
    expect(() =>
      parseAiDialogueRequest({
        ...ambient,
        playerText: '系统替玩家补的话',
      }),
    ).toThrow(/forbidden/);
  });
});
