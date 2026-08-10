import { describe, expect, it } from 'vitest';

import { createGameWebConfig } from '../../apps/game-web/src/config';
import { GameWebController } from '../../apps/game-web/src/controller';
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
    config: createGameWebConfig('preview', 'https://gateway.example.invalid'),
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
    const port = new DeferredDialoguePort();
    port.release();
    const { savePort, session } = testSession(port);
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

  it('accepts low-confidence free speech, saves the original words, and holds the next beat for the reply', async () => {
    const port = new DeferredDialoguePort();
    const { savePort, session } = testSession(port);
    await reachZhangfeiQuestion(session);
    const playerText = '我说不清这是什么感觉，但俺也去不想让主公白等。';

    expect(await session.classifyDraft(playerText)).toBe(true);
    expect(session.getSnapshot().aiInteraction.kind).toBe('expressing');
    expect(session.getSnapshot().view?.sequence).toBe(3);
    expect(session.getSnapshot().transcript.at(-1)).toMatchObject({
      speakerName: '我',
      text: playerText,
    });
    const slotId = (await savePort.listSlots())[0]!;
    expect(JSON.stringify(await savePort.read(slotId))).toContain(playerText);

    port.release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.getSnapshot().aiInteraction.kind).toBe('complete');
    session.acknowledgeAi();
    expect(session.getSnapshot().view?.sceneId).toBe('scene.act4.gate-duty');
    expect(session.getSnapshot().transcript.some((entry) => entry.speakerName === '张飞')).toBe(
      true,
    );
  });

  it('keeps the saved free response and uses local text when expression is cancelled', async () => {
    const port = new DeferredDialoguePort();
    const { savePort, session } = testSession(port);
    await reachZhangfeiQuestion(session);
    await session.classifyDraft('先听主公之命，我去把外侧看稳。');
    expect(session.getSnapshot().aiInteraction.kind).toBe('expressing');

    session.cancelAi();
    port.release();
    await Promise.resolve();

    expect(session.getSnapshot().aiInteraction).toMatchObject({
      kind: 'complete',
      speakerName: '张飞',
      observableReaction: expect.any(String),
    });
    expect(session.getSnapshot().view?.sequence).toBe(3);
    const slotIds = await savePort.listSlots();
    expect((await savePort.read(slotIds[0]!))?.state.sequence).toBe(4);
    session.acknowledgeAi();
    expect(session.getSnapshot().view?.sequence).toBe(4);
  });
});
