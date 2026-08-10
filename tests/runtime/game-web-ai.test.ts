import { describe, expect, it } from 'vitest';

import { HttpAiPort } from '../../apps/game-web/src/ai/http-ai-port';
import { MockAiPort } from '../../apps/game-web/src/ai/mock-ai-port';
import { GameWebController } from '../../apps/game-web/src/controller';
import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
  parseAiDialogueRequest,
  parseAiInteractionCandidateRequest,
  stableId,
} from '../../packages/contracts/src/index';
import { FIRST_SLICE_ACTION_IDS } from '../../packages/game-domain/src/index';
import { MemorySavePort } from '../../packages/game-runtime/src/index';
import { TEST_AI_SPEAKER_CONTEXT } from '../ai-fixtures';

function interactionRequest() {
  return parseAiInteractionCandidateRequest({
    contractVersion: AI_INTERACTION_CONTRACT_VERSION,
    requestId: 'request.web-ai.interaction',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    playerText: '我像是从后世来的。',
    allowedCandidates: [
      {
        candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
        kind: 'expression',
        label: '坦言来自后世',
        description: '说出未经证明的来历。',
      },
    ],
    visibleFacts: [],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
  });
}

function dialogueRequest() {
  return parseAiDialogueRequest({
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    requestId: 'request.web-ai.dialogue',
    chapterId: 'longzhong',
    actId: 'act.longzhong.third-visit',
    sceneId: 'scene.act4.zhangfei-question',
    speakerId: 'zhang-fei',
    turnKind: 'confirmed_action',
    candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
    visibleFacts: [],
    speakerContext: TEST_AI_SPEAKER_CONTEXT,
    maxCharacters: 180,
  });
}

function ndjsonRecords(request: ReturnType<typeof dialogueRequest>, finalText: string) {
  return [
    { contractVersion: 6, type: 'start', requestId: request.requestId },
    { contractVersion: 6, type: 'text_delta', requestId: request.requestId, text: finalText },
    {
      contractVersion: 6,
      type: 'complete',
      requestId: request.requestId,
      response: {
        contractVersion: 6,
        requestId: request.requestId,
        line: {
          speakerId: 'zhang-fei',
          text: finalText,
          emotion: 'firm',
          citedFactIds: [],
        },
        observableReaction: '张飞抱起双臂，仍盯着你。',
        transitionText: '他朝外侧空地一抬下巴。',
      },
    },
  ];
}

describe('game-web AI adapters', () => {
  it('uses a deterministic mock without expanding the current whitelist', async () => {
    const port = new MockAiPort();
    const request = interactionRequest();
    const response = await port.classifyInteraction(request);
    expect(response).toEqual({
      contractVersion: 3,
      requestId: request.requestId,
      candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
      confidence: 'high',
    });
    const events = [];
    for await (const event of port.streamDialogue(dialogueRequest())) events.push(event);
    expect(events.map((event) => event.type)).toEqual(['start', 'text_delta', 'complete']);
  });

  it('lets the offline response acknowledge a resolved incident instead of asking for action again', async () => {
    const request = parseAiDialogueRequest({
      ...dialogueRequest(),
      requestId: 'request.web-ai.completed-incident',
      sceneId: 'scene.act4.gate-incident',
      candidateId: 'interaction-candidate.incident.free-action',
      visibleFacts: [
        {
          key: 'fact.act4.gate-duty-completed',
          value: true,
          disclosure: 'confirmed_result',
          statement: '这名亲卫已经完成自己选择的外侧职责。',
        },
      ],
    });
    const events = [];
    for await (const event of new MockAiPort().streamDialogue(request)) events.push(event);
    const completed = events.at(-1);
    expect(completed?.type).toBe('complete');
    if (completed?.type !== 'complete') throw new Error('missing completed mock response');
    expect(completed.response.line.text).toContain('已经收住');
    expect(completed.response.transitionText).not.toContain('等你把话落到行动');
  });

  it('strictly validates an NDJSON stream before publishing completion', async () => {
    const request = dialogueRequest();
    const records = ndjsonRecords(request, '俺只记下这个怪说法，眼下还没有真凭据。');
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

  it('rejects a stream whose deltas disagree with the validated final line', async () => {
    const request = dialogueRequest();
    const records = ndjsonRecords(request, '乙');
    records[1] = {
      contractVersion: 6,
      type: 'text_delta',
      requestId: request.requestId,
      text: '甲',
    };
    const fetcher: typeof fetch = async () =>
      new Response(`${records.map((record) => JSON.stringify(record)).join('\n')}\n`);
    const consume = async () => {
      for await (const event of new HttpAiPort(
        'https://ai.example.invalid',
        fetcher,
      ).streamDialogue(request))
        void event;
    };
    await expect(consume()).rejects.toThrow(/do not match/);
  });
});

async function reachQuestion(controller: GameWebController) {
  const opening = await controller.startNew(stableId.saveSlot('slot.web-ai-ordering'));
  const approach = await controller.dispatchOption(opening.options[0]!);
  const continueOption = approach.view.options.find((option) => option.kind === 'continue');
  if (continueOption === undefined) throw new Error('missing approach continuation');
  const outer = await controller.dispatchOption(continueOption);
  return controller.dispatchOption(outer.view.options[0]!);
}

describe('game-web free interaction ordering', () => {
  it('classifies, saves the original turn, then expresses from the updated memory', async () => {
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
    const question = await reachQuestion(controller);
    const candidate = await controller.classifyDraft('我像是从后世来的。');
    expect(candidate?.option.actionId).toBe(FIRST_SLICE_ACTION_IDS.confirmFutureOrigin);

    const confirmed = await controller.dispatchPreparedInteraction(candidate!);
    expect(confirmed.aiExpression).not.toBeNull();
    const generated = await controller.generateExpression(
      confirmed.aiExpression!,
      '张飞',
      candidate?.playerText,
    );
    expect(generated.text.length).toBeGreaterThan(0);
    expect(generated.observableReaction.length).toBeGreaterThan(0);
    const slot = (await savePort.listSlots())[0]!;
    const saved = await savePort.read(slot);
    expect(question.view.sceneId).toBe('scene.act4.zhangfei-question');
    expect(saved?.state.consumedActionIds).toContain(FIRST_SLICE_ACTION_IDS.confirmFutureOrigin);
    expect(JSON.stringify(saved)).toContain('我像是从后世来的');
    expect(JSON.stringify(saved)).not.toContain(generated.text);
  });
});
