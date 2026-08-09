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
  matchFirstSliceIntentCandidate,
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

async function reachGateWatch() {
  const fixture = runtimeWith();
  await fixture.runtime.startNew(slotId);
  const transition = await fixture.runtime.dispatch({
    type: 'choose',
    clientActionId: 'command.ai-request.take-duty',
    actionId: FIRST_SLICE_ACTION_IDS.takeGateDuty,
  });
  return { ...fixture, view: transition.view };
}

describe('first-slice AI request projection', () => {
  it('builds a strict, minimal intent request from the gate-watch state', async () => {
    const { runtime } = await reachGateWatch();
    const request = runtime.buildIntentCandidateRequest(
      'request.ai-request.intent',
      '我明白三将军心疼主公，但还是先照主公的吩咐守住门首。',
    );

    expect(request.speakerId).toBe('zhang-fei');
    expect(request.allowedIntents.map((intent) => intent.intentId)).toEqual(
      Object.values(FIRST_SLICE_INTENT_IDS),
    );
    expect(request.visibleFacts.map((fact) => fact.key)).toEqual([
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
    ]);
    expect(JSON.stringify(request)).not.toContain('private-counsel');
  });

  it('maps only a non-low-confidence whitelisted candidate to the current option', async () => {
    const { runtime, view } = await reachGateWatch();
    const request = runtime.buildIntentCandidateRequest(
      'request.ai-request.candidate',
      '先把马匹和外围看稳。',
    );
    const response = {
      contractVersion: 1,
      requestId: request.requestId,
      candidateIntentId: FIRST_SLICE_INTENT_IDS.redirectToGuardDuty,
      confidence: 'high',
    };

    expect(matchFirstSliceIntentCandidate(request, response, view)?.actionId).toBe(
      FIRST_SLICE_ACTION_IDS.confirmGuardDuty,
    );
    expect(
      matchFirstSliceIntentCandidate(request, { ...response, confidence: 'low' }, view),
    ).toBeNull();
    expect(() =>
      matchFirstSliceIntentCandidate(
        request,
        { ...response, candidateIntentId: 'intent.zhangfei.not-allowed' },
        view,
      ),
    ).toThrow(/not allowed/);
  });
});

describe('first-slice AI expression projection', () => {
  it('creates an expression context only after the confirmed intent is saved', async () => {
    const { runtime, port, view } = await reachGateWatch();
    const guardOption = view.options.find(
      (option) => String(option.selectionId) === FIRST_SLICE_INTENT_IDS.redirectToGuardDuty,
    )!;
    const result = await runtime.dispatch(
      buildGameActionForOption(guardOption, 'command.ai-request.confirm'),
    );
    const expression = result.aiExpression;

    expect(result.status).toBe('applied');
    expect(expression).not.toBeNull();
    expect(expression?.sceneId).toBe('scene.act4.gate-watch');
    expect(expression?.visibleFacts.map((fact) => fact.key)).toEqual([
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
      FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
    ]);
    const dialogue = buildFirstSliceDialogueRequest(
      expression!,
      'request.ai-request.dialogue',
      '先把马匹和外围看稳。',
    );
    expect(dialogue.intentId).toBe(FIRST_SLICE_INTENT_IDS.redirectToGuardDuty);
    expect(dialogue.maxCharacters).toBe(140);
    expect(JSON.stringify(await port.read(slotId))).not.toContain('先把马匹和外围看稳');
  });

  it('rejects classification outside the declared free-text scene and over the 280 limit', async () => {
    const fixture = runtimeWith();
    await fixture.runtime.startNew(slotId);

    expect(() =>
      fixture.runtime.buildIntentCandidateRequest('request.ai-request.early', '先守令'),
    ).toThrow(/does not accept/);
    await fixture.runtime.dispatch({
      type: 'choose',
      clientActionId: 'command.ai-request.limit.take-duty',
      actionId: FIRST_SLICE_ACTION_IDS.takeGateDuty,
    });
    expect(() =>
      fixture.runtime.buildIntentCandidateRequest('request.ai-request.limit', '人'.repeat(281)),
    ).toThrow(/1-280/);
  });
});
