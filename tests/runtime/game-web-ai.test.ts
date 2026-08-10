import { describe, expect, it } from 'vitest';

import { HttpAiPort } from '../../apps/game-web/src/ai/http-ai-port';
import { GameWebController } from '../../apps/game-web/src/controller';
import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiInteractionCandidateResponse,
  stableId,
  type AiDialogueRequest,
  type AiDialogueStreamEvent,
  type AiInteractionCandidateRequest,
  type AiInteractionCandidateResponse,
  type AiPort,
} from '../../packages/contracts/src/index';
import { FIRST_SLICE_ACTION_IDS } from '../../packages/game-domain/src/index';
import { MemorySavePort } from '../../packages/game-runtime/src/index';
import { TEST_AI_SPEAKER_CONTEXT } from '../ai-fixtures';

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

class ScriptedTestAiPort implements AiPort {
  classifyInteraction(
    request: AiInteractionCandidateRequest,
  ): Promise<AiInteractionCandidateResponse> {
    const selected = request.allowedCandidates.find(
      (candidate) => candidate.candidateId === 'interaction-candidate.zhangfei.claim-future-origin',
    );
    return Promise.resolve(
      parseAiInteractionCandidateResponse({
        contractVersion: AI_INTERACTION_CONTRACT_VERSION,
        requestId: request.requestId,
        candidateId: selected?.candidateId ?? null,
        confidence: selected === undefined ? 'low' : 'high',
      }),
    );
  }

  async *streamDialogue(request: AiDialogueRequest): AsyncIterable<AiDialogueStreamEvent> {
    const text = '俺只记下这句话；有没有根据，还要看后来真正发生的事。';
    const response = parseAiDialogueResponse({
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      requestId: request.requestId,
      line: {
        speakerId: request.speakerId,
        text,
        emotion: 'firm',
        citedFactIds: [],
      },
      observableReaction: '张飞看了你一眼，没有替这句话补上任何事实。',
      transitionText: null,
    });
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'start',
      requestId: request.requestId,
    };
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'text_delta',
      requestId: request.requestId,
      text,
    };
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'complete',
      requestId: request.requestId,
      response,
    };
  }
}

describe('game-web AI adapters', () => {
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
      new ScriptedTestAiPort(),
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
