import { describe, expect, it } from 'vitest';

import { stableId } from '../../packages/contracts/src/index';
import {
  FIRST_SLICE_ACTION_IDS,
  FIRST_SLICE_FACT_IDS,
  FIRST_SLICE_INTENT_IDS,
} from '../../packages/game-domain/src/index';
import {
  MemorySavePort,
  buildFirstSliceDialogueRequest,
  buildGameActionForFreeText,
  buildGameActionForOption,
  createFirstSliceRuntime,
  matchFirstSliceInteractionCandidate,
} from '../../packages/game-runtime/src/index';

const slotId = stableId.saveSlot('slot.first-slice-ai-requests');

function runtimeWith(port = new MemorySavePort()) {
  return {
    port,
    runtime: createFirstSliceRuntime({
      savePort: port,
      clock: { nowMs: () => 1_786_000_000_000 },
    }),
  };
}

async function reachZhangfeiQuestion() {
  const fixture = runtimeWith();
  await fixture.runtime.startNew(slotId);
  await fixture.runtime.dispatch({
    type: 'choose',
    clientActionId: 'command.ai-request.awaken',
    actionId: FIRST_SLICE_ACTION_IDS.awakenIntoHistory,
  });
  await fixture.runtime.dispatch({
    type: 'choose',
    clientActionId: 'command.ai-request.reach-cottage',
    actionId: FIRST_SLICE_ACTION_IDS.continueToOuterOrder,
  });
  const question = await fixture.runtime.dispatch({
    type: 'choose',
    clientActionId: 'command.ai-request.accept-order',
    actionId: FIRST_SLICE_ACTION_IDS.acceptOuterOrder,
  });
  return { ...fixture, view: question.view };
}

describe('first-slice AI candidate projection', () => {
  it('keeps the approach fallback executable and closes that free turn after the original words apply', async () => {
    const { runtime, port } = runtimeWith();
    await runtime.startNew(slotId);
    await runtime.dispatch({
      type: 'choose',
      clientActionId: 'command.ai-request.approach.awaken',
      actionId: FIRST_SLICE_ACTION_IDS.awakenIntoHistory,
    });
    const fallback = runtime.currentInteractionOptions().find((option) => option.fallback);
    expect(fallback?.actionId).toBe(FIRST_SLICE_ACTION_IDS.freeApproachInteraction);
    const playerText = '我问主公：若先生仍不肯见，主公还会再来吗？';

    const result = await runtime.dispatch(
      buildGameActionForFreeText(fallback!, 'command.ai-request.approach.free', playerText),
    );

    expect(result.status).toBe('applied');
    expect(result.aiExpression?.speakerContext.knownFacts.map((fact) => fact.statement)).toContain(
      `这名亲卫在山路上的原话是：“${playerText}”`,
    );
    expect(result.view.playerTurns).toContainEqual({
      turnId: 'player-turn.approach',
      continuityId: 'continuity.act4.introduction',
      text: playerText,
    });
    expect(result.view.interaction.freeText).toBeNull();
    expect(JSON.stringify(await port.read(slotId))).toContain(playerText);
  });

  it('builds a strict, minimal request from the current interaction window', async () => {
    const { runtime } = await reachZhangfeiQuestion();
    const request = runtime.buildInteractionCandidateRequest(
      'request.ai-request.interaction',
      '我像是从后世来的，但眼下先照主公的命令做事。',
    );

    expect(request.contractVersion).toBe(3);
    expect(request.speakerId).toBe('zhang-fei');
    expect(request.allowedCandidates).toHaveLength(8);
    expect(request.allowedCandidates.map((candidate) => candidate.kind)).toContain('question');
    expect(request.visibleFacts.map((fact) => fact.key)).toEqual([
      FIRST_SLICE_FACT_IDS.thirdVisitStarted,
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
    ]);
    expect(request.speakerContext.memories.map((memory) => memory.semanticId)).toEqual([
      'memory-semantic.zhangfei-restrained-at-cottage',
    ]);
    expect(request.speakerContext.knownFacts.map((fact) => fact.statement)).toContain(
      '草庐没有起火。',
    );
    expect(JSON.stringify(request.speakerContext)).not.toContain('后世');
    expect(JSON.stringify(request)).not.toContain('private-counsel');
  });

  it('maps only a confident whitelisted candidate that is still visible', async () => {
    const { runtime } = await reachZhangfeiQuestion();
    const options = runtime.currentInteractionOptions();
    const request = runtime.buildInteractionCandidateRequest(
      'request.ai-request.candidate',
      '我来自后世。',
    );
    const response = {
      contractVersion: 3,
      requestId: request.requestId,
      candidateId: 'interaction-candidate.zhangfei.claim-future-origin',
      confidence: 'high',
    };

    expect(matchFirstSliceInteractionCandidate(request, response, options)?.actionId).toBe(
      FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    );
    expect(
      matchFirstSliceInteractionCandidate(request, { ...response, confidence: 'low' }, options)
        ?.actionId,
    ).toBe(FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse);
    expect(() =>
      matchFirstSliceInteractionCandidate(
        request,
        { ...response, candidateId: 'interaction-candidate.hidden-future-answer' },
        options,
      ),
    ).toThrow(/not allowed/);
  });
});

describe('first-slice AI expression projection', () => {
  it('creates dialogue context only after the local rule saves the confirmed candidate', async () => {
    const { runtime, port } = await reachZhangfeiQuestion();
    const futureOption = runtime
      .currentInteractionOptions()
      .find((option) => option.actionId === FIRST_SLICE_ACTION_IDS.confirmFutureOrigin)!;
    const result = await runtime.dispatch(
      buildGameActionForOption(futureOption, 'command.ai-request.confirm-future'),
    );
    const expression = result.aiExpression;

    expect(result.status).toBe('applied');
    expect(expression?.candidateId).toBe(futureOption.candidateId);
    expect(expression?.visibleFacts.map((fact) => fact.key)).toEqual([
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
      FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
      FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin,
    ]);
    const dialogue = buildFirstSliceDialogueRequest(
      expression!,
      'request.ai-request.dialogue',
      '我来自后世。',
    );
    expect(dialogue.contractVersion).toBe(6);
    expect(dialogue.turnKind).toBe('confirmed_action');
    expect(dialogue.candidateId).toBe(futureOption.candidateId);
    expect(dialogue.maxCharacters).toBe(180);
    expect(dialogue.speakerContext.memories.map((memory) => memory.semanticId)).toEqual([
      'memory-semantic.zhangfei-restrained-at-cottage',
      'memory-semantic.zhangfei-heard-future-origin-claim',
    ]);
    expect(dialogue.speakerContext.currentDisposition).toContain('警惕');
    expect(dialogue.speakerContext.openMatters).toEqual([
      expect.objectContaining({ matterId: 'matter.zhangfei.future-origin-claim' }),
    ]);
    expect(dialogue.speakerContext.knownFacts.map((fact) => fact.statement)).toContain(
      '这名亲卫自称来自后世；此说法尚无证据。',
    );
    expect(JSON.stringify(await port.read(slotId))).not.toContain('我来自后世');
    expect(result.view.openMatters).toHaveLength(1);
  });
});

describe('first-slice saved player words', () => {
  it('saves the exact submitted words and gives Zhang Fei that memory before he replies', async () => {
    const { runtime, port } = await reachZhangfeiQuestion();
    const fallback = runtime
      .currentInteractionOptions()
      .find((option) => option.actionId === FIRST_SLICE_ACTION_IDS.freeZhangfeiResponse)!;
    const playerText = '我只记得后世说这次等待很要紧，但眼下先把人马看稳。';
    const result = await runtime.dispatch(
      buildGameActionForFreeText(fallback, 'command.ai-request.free-response', playerText),
    );

    expect(result.status).toBe('applied');
    expect(result.aiExpression?.speakerContext.knownFacts.map((fact) => fact.statement)).toContain(
      `这名亲卫刚才原话是：“${playerText}”`,
    );
    expect(JSON.stringify(await port.read(slotId))).toContain(playerText);
    const restored = await runtimeWith(port).runtime.load(slotId);
    expect(restored.playerTurns).toContainEqual({
      turnId: 'player-turn.zhangfei-response',
      continuityId: 'continuity.act4.cottage-outside',
      text: playerText,
    });
  });

  it('rejects free text outside declared windows and text over the resource limit', async () => {
    const fixture = runtimeWith();
    await fixture.runtime.startNew(slotId);
    expect(() =>
      fixture.runtime.buildInteractionCandidateRequest('request.ai-request.early', '先守令'),
    ).toThrow(/does not accept/);

    await fixture.runtime.dispatch({
      type: 'choose',
      clientActionId: 'command.ai-request.limit.awaken',
      actionId: FIRST_SLICE_ACTION_IDS.awakenIntoHistory,
    });
    expect(() =>
      fixture.runtime.buildInteractionCandidateRequest(
        'request.ai-request.limit',
        '人'.repeat(281),
      ),
    ).toThrow(/1-280/);
    expect(FIRST_SLICE_INTENT_IDS.claimFutureOrigin).toBe('intent.zhangfei.claim-future-origin');
  });
});
