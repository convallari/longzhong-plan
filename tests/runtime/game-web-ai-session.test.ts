import { describe, expect, it } from 'vitest';

import { createGameWebConfig } from '../../apps/game-web/src/config';
import { GameWebController } from '../../apps/game-web/src/controller';
import { GameWebSessionModel } from '../../apps/game-web/src/use-game-web-session';
import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTENT_CONTRACT_VERSION,
  parseAiDialogueResponse,
  parseAiIntentCandidateResponse,
  stableId,
  type AiDialogueRequest,
  type AiDialogueStreamEvent,
  type AiIntentCandidateRequest,
  type AiIntentCandidateResponse,
  type AiPort,
} from '../../packages/contracts/src/index';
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

class DeferredIntentPort implements AiPort {
  request: AiIntentCandidateRequest | null = null;
  private resolveCandidate: ((value: AiIntentCandidateResponse) => void) | null = null;

  classifyIntent(request: AiIntentCandidateRequest): Promise<AiIntentCandidateResponse> {
    this.request = request;
    return new Promise((resolve) => {
      this.resolveCandidate = resolve;
    });
  }

  resolve(): void {
    if (this.request === null || this.resolveCandidate === null) throw new Error('not pending');
    this.resolveCandidate(
      parseAiIntentCandidateResponse({
        contractVersion: AI_INTENT_CONTRACT_VERSION,
        requestId: this.request.requestId,
        candidateIntentId: 'intent.zhangfei.restate-lord-order',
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

  classifyIntent(request: AiIntentCandidateRequest): Promise<AiIntentCandidateResponse> {
    return Promise.resolve(
      parseAiIntentCandidateResponse({
        contractVersion: AI_INTENT_CONTRACT_VERSION,
        requestId: request.requestId,
        candidateIntentId: null,
        confidence: 'low',
      }),
    );
  }

  release(): void {
    this.releaseDialogue?.();
  }

  async *streamDialogue(request: AiDialogueRequest): AsyncIterable<AiDialogueStreamEvent> {
    const text = '既听见哥哥的命令，便把门首守稳。';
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
      }),
    };
  }
}

async function reachGateWatch(session: GameWebSessionModel): Promise<void> {
  await session.boot();
  await session.startNew();
  const option = session.getSnapshot().view?.options[0];
  if (option === undefined) throw new Error('missing approach option');
  await session.selectOption(option);
}

describe('game-web AI session cancellation', () => {
  it('discards a late classification result after the player cancels', async () => {
    const port = new DeferredIntentPort();
    const { session } = testSession(port);
    await reachGateWatch(session);

    const pending = session.classifyDraft('先听主公的命令。');
    expect(session.getSnapshot().aiInteraction.kind).toBe('classifying');
    session.cancelAi();
    port.resolve();
    await pending;

    expect(session.getSnapshot().aiInteraction).toEqual({ kind: 'idle' });
    expect(session.getSnapshot().view?.sequence).toBe(1);
  });

  it('keeps the saved intent and uses fixed text when expression waiting is cancelled', async () => {
    const port = new DeferredDialoguePort();
    const { savePort, session } = testSession(port);
    await reachGateWatch(session);
    const intent = session.getSnapshot().view?.options[0];
    if (intent === undefined) throw new Error('missing intent option');
    await session.selectOption(intent);
    await session.confirmIntent();
    expect(session.getSnapshot().aiInteraction.kind).toBe('expressing');

    session.cancelAi();
    port.release();
    await Promise.resolve();

    expect(session.getSnapshot().aiInteraction).toMatchObject({
      kind: 'complete',
      source: 'fixed',
    });
    expect(session.getSnapshot().view?.sequence).toBe(2);
    const slotIds = await savePort.listSlots();
    expect((await savePort.read(slotIds[0]!))?.state.sequence).toBe(2);
  });
});
