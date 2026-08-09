import { describe, expect, it } from 'vitest';

import { createGameWebConfig } from '../../apps/game-web/src/config';
import { GameWebController } from '../../apps/game-web/src/controller';
import { MockAiPort } from '../../apps/game-web/src/ai/mock-ai-port';
import { GameWebSessionModel } from '../../apps/game-web/src/use-game-web-session';
import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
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

function testWindow(): Window {
  return {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  } as unknown as Window;
}

function testSession(aiPort: AiPort) {
  const savePort = new MemorySavePort();
  let commandSequence = 0;
  let requestSequence = 0;
  const controller = new GameWebController(
    savePort,
    { nowMs: () => 1_786_000_000_000 + commandSequence },
    () => stableId.command(`command.ai-session.${++commandSequence}`),
    () => stableId.request(`request.ai-session.${++requestSequence}`),
    aiPort,
  );
  const resources = {
    config: createGameWebConfig('preview'),
    controller,
    close: async () => undefined,
  };
  const session = new GameWebSessionModel(testWindow(), async () => ({
    status: 'ready',
    resources,
  }));
  return { savePort, session };
}

class DeferredInteractionPort implements AiPort {
  request: AiInteractionCandidateRequest | null = null;
  private resolveCandidate: ((value: AiInteractionCandidateResponse) => void) | null = null;

  classifyInteraction(
    request: AiInteractionCandidateRequest,
  ): Promise<AiInteractionCandidateResponse> {
    this.request = request;
    return new Promise((resolve) => {
      this.resolveCandidate = resolve;
    });
  }

  resolve(): void {
    if (this.request === null || this.resolveCandidate === null) throw new Error('not pending');
    this.resolveCandidate(
      parseAiInteractionCandidateResponse({
        contractVersion: AI_INTERACTION_CONTRACT_VERSION,
        requestId: this.request.requestId,
        candidateId: 'interaction-candidate.zhangfei.restate-order',
        confidence: 'high',
      }),
    );
  }

  streamDialogue(): AsyncIterable<AiDialogueStreamEvent> {
    return {
      [Symbol.asyncIterator]() {
        return { next: () => Promise.reject(new Error('not used')) };
      },
    };
  }
}

class DeferredDialoguePort implements AiPort {
  private releaseDialogue: (() => void) | null = null;
  private readonly dialogueGate = new Promise<void>((resolve) => {
    this.releaseDialogue = resolve;
  });

  classifyInteraction(
    request: AiInteractionCandidateRequest,
  ): Promise<AiInteractionCandidateResponse> {
    return Promise.resolve(
      parseAiInteractionCandidateResponse({
        contractVersion: AI_INTERACTION_CONTRACT_VERSION,
        requestId: request.requestId,
        candidateId: null,
        confidence: 'low',
      }),
    );
  }

  release(): void {
    this.releaseDialogue?.();
  }

  async *streamDialogue(request: AiDialogueRequest): AsyncIterable<AiDialogueStreamEvent> {
    const text = '命令俺听得见。你把外侧差事做稳便是。';
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'start',
      requestId: request.requestId,
    };
    await this.dialogueGate;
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
      response: parseAiDialogueResponse({
        contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
        requestId: request.requestId,
        line: { speakerId: 'zhang-fei', text, emotion: 'firm', citedFactIds: [] },
        observableReaction: '张飞抱着双臂，目光仍停在你身上。',
        transitionText: '他朝人马聚集处一抬下巴。',
      }),
    };
  }
}

async function reachZhangfeiQuestion(session: GameWebSessionModel): Promise<void> {
  await session.boot();
  await session.startNew();
  await session.selectOption(session.getSnapshot().view!.options[0]!);
  const continueOption = session
    .getSnapshot()
    .view!.options.find((option) => option.kind === 'continue');
  if (continueOption === undefined) throw new Error('missing approach continuation');
  await session.selectOption(continueOption);
  await session.selectOption(session.getSnapshot().view!.options[0]!);
  expect(session.getSnapshot().view?.sceneId).toBe('scene.act4.zhangfei-question');
}

describe('game-web AI session cancellation', () => {
  it('lets the NPC react to silence without choosing, advancing, or rewriting the save', async () => {
    const { savePort, session } = testSession(new MockAiPort());
    await reachZhangfeiQuestion(session);
    const slotId = (await savePort.listSlots())[0]!;
    const before = await savePort.read(slotId);

    expect(await session.playerIdle()).toBe(true);

    expect(session.getSnapshot().aiInteraction).toMatchObject({
      kind: 'ambient',
      speakerName: '张飞',
    });
    expect(session.getSnapshot().view?.sequence).toBe(3);
    expect(await savePort.read(slotId)).toEqual(before);
    expect(await session.playerIdle()).toBe(false);
  });

  it('discards a late classification result after the player cancels', async () => {
    const port = new DeferredInteractionPort();
    const { session } = testSession(port);
    await reachZhangfeiQuestion(session);

    const pending = session.classifyDraft('先听主公的命令。');
    expect(session.getSnapshot().aiInteraction.kind).toBe('classifying');
    session.cancelAi();
    port.resolve();
    await pending;

    expect(session.getSnapshot().aiInteraction).toEqual({ kind: 'idle' });
    expect(session.getSnapshot().view?.sequence).toBe(3);
  });

  it('keeps the saved fixed response and uses local text when expression is cancelled', async () => {
    const port = new DeferredDialoguePort();
    const { savePort, session } = testSession(port);
    await reachZhangfeiQuestion(session);
    const option = session
      .getSnapshot()
      .view?.options.find(
        (candidate) => candidate.actionId === FIRST_SLICE_ACTION_IDS.confirmOrder,
      );
    if (option === undefined) throw new Error('missing fixed expression');
    await session.selectOption(option);
    expect(session.getSnapshot().aiInteraction.kind).toBe('expressing');

    session.cancelAi();
    port.release();
    await Promise.resolve();

    expect(session.getSnapshot().aiInteraction).toMatchObject({
      kind: 'complete',
      speakerName: '张飞',
      observableReaction: expect.any(String),
    });
    expect(session.getSnapshot().view?.sequence).toBe(4);
    const slotIds = await savePort.listSlots();
    expect((await savePort.read(slotIds[0]!))?.state.sequence).toBe(4);
  });
});
