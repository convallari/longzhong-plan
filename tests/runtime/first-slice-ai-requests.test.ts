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
  it('builds a strict, minimal request from the current interaction window', async () => {
    const { runtime } = await reachZhangfeiQuestion();
    const request = runtime.buildInteractionCandidateRequest(
      'request.ai-request.interaction',
      '我像是从后世来的，但眼下先照主公的命令做事。',
    );

    expect(request.contractVersion).toBe(3);
    expect(request.speakerId).toBe('zhang-fei');
    expect(request.allowedCandidates).toHaveLength(7);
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
    const { runtime, view } = await reachZhangfeiQuestion();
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

    expect(matchFirstSliceInteractionCandidate(request, response, view)?.actionId).toBe(
      FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    );
    expect(
      matchFirstSliceInteractionCandidate(request, { ...response, confidence: 'low' }, view),
    ).toBeNull();
    expect(() =>
      matchFirstSliceInteractionCandidate(
        request,
        { ...response, candidateId: 'interaction-candidate.hidden-future-answer' },
        view,
      ),
    ).toThrow(/not allowed/);
  });
});

describe('first-slice AI expression projection', () => {
  it('creates dialogue context only after the local rule saves the confirmed candidate', async () => {
    const { runtime, port, view } = await reachZhangfeiQuestion();
    const futureOption = view.options.find(
      (option) => option.actionId === FIRST_SLICE_ACTION_IDS.confirmFutureOrigin,
    )!;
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
