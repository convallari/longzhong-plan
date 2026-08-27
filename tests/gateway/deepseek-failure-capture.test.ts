import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function rawResponse(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function invalidProposal(actionTag: string, emotionalState: string) {
  return {
    actionTag,
    scene: {
      worldActionResult: {
        status: 'success',
        before: [],
        result: [
          {
            stageDirection: {
              depictedCharacterIds: ['liu-bei'],
              text: '刘备核对了随行准备。',
            },
          },
        ],
      },
    },
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
  };
}

describe('DeepSeek failed response capture', () => {
  it('captures the exact initial and repaired model replies outside the public diagnostic', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.deepseek.failure.raw-contract-replies',
      'liu-bei',
    );
    const action = request.allowedActions.find(
      (candidate) => candidate.allowedLocationIds.length === 0,
    )!;
    const initialRaw = JSON.stringify(
      invalidProposal('world-action.unavailable', request.actor.emotionalState),
      null,
      2,
    );
    const repairedRaw = JSON.stringify({
      actionTag: action.actionTag,
      scene: { worldActionResult: { status: 'success', before: [], result: [] } },
    });
    const captured: unknown[] = [];
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(rawResponse(initialRaw))
      .mockResolvedValueOnce(rawResponse(repairedRaw));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
      failureCaptureSink: { write: (event) => captured.push(event) },
    });

    await expect(provider.evolveWorld(request, new AbortController().signal)).rejects.toMatchObject(
      { kind: 'invalid_response' },
    );
    expect(captured).toEqual([
      {
        requestId: request.requestId,
        route: 'world',
        generation: 'initial',
        structuralAttempt: 1,
        stage: 'contract_validation',
        issue: 'AI world action is not allowed',
        payloadKind: 'message_content',
        rawResponse: initialRaw,
      },
      {
        requestId: request.requestId,
        route: 'world',
        generation: 'contract_repair',
        structuralAttempt: 1,
        stage: 'contract_validation',
        issue: 'ProviderWorldScene.worldActionResult must contain at least one visible result beat',
        payloadKind: 'message_content',
        rawResponse: repairedRaw,
      },
    ]);
  });
});
