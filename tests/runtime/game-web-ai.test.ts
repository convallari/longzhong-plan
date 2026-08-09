import { describe, expect, it } from 'vitest';

import { HttpAiPort } from '../../apps/game-web/src/ai/http-ai-port';
import { MockAiPort } from '../../apps/game-web/src/ai/mock-ai-port';
import { GameWebController } from '../../apps/game-web/src/controller';
import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTENT_CONTRACT_VERSION,
  parseAiDialogueRequest,
  parseAiIntentCandidateRequest,
  stableId,
} from '../../packages/contracts/src/index';
import { FIRST_SLICE_ACTION_IDS } from '../../packages/game-domain/src/index';
import { MemorySavePort } from '../../packages/game-runtime/src/index';

function mockRequest() {
  return parseAiIntentCandidateRequest({
    contractVersion: AI_INTENT_CONTRACT_VERSION,
    requestId: 'request.web-ai.intent',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-watch',
    speakerId: 'zhang-fei',
    playerText: '先把马匹和外围看稳。',
    allowedIntents: [
      {
        intentId: 'intent.zhangfei.redirect-to-guard-duty',
        label: '先把外围看住',
        description: '不争孔明名实，先完成守卫职责。',
      },
    ],
    visibleFacts: [],
  });
}

function dialogueRequest() {
  return parseAiDialogueRequest({
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    requestId: 'request.web-ai.dialogue',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.gate-watch',
    speakerId: 'zhang-fei',
    intentId: 'intent.zhangfei.redirect-to-guard-duty',
    visibleFacts: [],
    maxCharacters: 140,
  });
}

describe('game-web AI adapters', () => {
  it('uses a deterministic mock without changing the request whitelist', async () => {
    const port = new MockAiPort();
    const request = mockRequest();
    const response = await port.classifyIntent(request);

    expect(response).toEqual({
      contractVersion: 1,
      requestId: request.requestId,
      candidateIntentId: 'intent.zhangfei.redirect-to-guard-duty',
      confidence: 'high',
    });
    const events = [];
    for await (const event of port.streamDialogue(dialogueRequest())) events.push(event);
    expect(events.map((event) => event.type)).toEqual(['start', 'text_delta', 'complete']);
  });

  it('strictly validates an NDJSON gateway stream before publishing completion', async () => {
    const request = dialogueRequest();
    const text = '先把马匹与山口看稳，莫让门前再添乱。';
    const records = [
      { contractVersion: 2, type: 'start', requestId: request.requestId },
      { contractVersion: 2, type: 'text_delta', requestId: request.requestId, text },
      {
        contractVersion: 2,
        type: 'complete',
        requestId: request.requestId,
        response: {
          contractVersion: 2,
          requestId: request.requestId,
          line: { speakerId: 'zhang-fei', text, emotion: 'firm', citedFactIds: [] },
        },
      },
    ];
    const fetcher: typeof fetch = async () =>
      new Response(`${records.map((record) => JSON.stringify(record)).join('\n')}\n`, {
        status: 200,
      });
    const events = [];
    for await (const event of new HttpAiPort('https://ai.example.invalid', fetcher).streamDialogue(
      request,
    )) {
      events.push(event);
    }
    expect(events.at(-1)?.type).toBe('complete');
  });

  it('rejects a stream whose visible deltas disagree with the validated final line', async () => {
    const request = dialogueRequest();
    const records = [
      { contractVersion: 2, type: 'start', requestId: request.requestId },
      { contractVersion: 2, type: 'text_delta', requestId: request.requestId, text: '甲' },
      {
        contractVersion: 2,
        type: 'complete',
        requestId: request.requestId,
        response: {
          contractVersion: 2,
          requestId: request.requestId,
          line: { speakerId: 'zhang-fei', text: '乙', emotion: 'firm', citedFactIds: [] },
        },
      },
    ];
    const fetcher: typeof fetch = async () =>
      new Response(`${records.map((record) => JSON.stringify(record)).join('\n')}\n`);
    const consume = async () => {
      for await (const event of new HttpAiPort(
        'https://ai.example.invalid',
        fetcher,
      ).streamDialogue(request)) {
        void event;
      }
    };

    await expect(consume()).rejects.toThrow(/do not match/);
  });
});

describe('game-web confirmed-intent AI ordering', () => {
  it('classifies, confirms, saves, then generates expression without saving verbatim text', async () => {
    const savePort = new MemorySavePort();
    let command = 0;
    let request = 0;
    const controller = new GameWebController(
      savePort,
      { nowMs: () => 1_786_000_000_000 + command },
      () => stableId.command(`command.web-ai.${++command}`),
      () => stableId.request(`request.web-ai.${++request}`),
      new MockAiPort(),
    );
    const slotId = stableId.saveSlot('slot.web-ai-ordering');
    const initial = await controller.startNew(slotId);
    const gateWatch = await controller.dispatchOption(initial.options[0]!);
    const candidate = await controller.classifyDraft('先把马匹和外围看稳。');

    expect(candidate?.source).toBe('classified');
    await expect(controller.dispatchOption(gateWatch.view.options[0]!)).rejects.toThrow(
      /explicitly confirmed/,
    );
    const confirmed = await controller.dispatchPreparedIntent(candidate!);
    expect(confirmed.aiExpression).not.toBeNull();
    const generated = await controller.generateExpression(
      confirmed.aiExpression!,
      '张飞',
      candidate?.playerText,
    );
    expect(generated.text.length).toBeGreaterThan(0);
    const saved = await savePort.read(slotId);
    expect(saved?.state.consumedActionIds).toContain(FIRST_SLICE_ACTION_IDS.confirmGuardDuty);
    expect(JSON.stringify(saved)).not.toContain('先把马匹和外围看稳');
    expect(JSON.stringify(saved)).not.toContain(generated.text);
  });
});
