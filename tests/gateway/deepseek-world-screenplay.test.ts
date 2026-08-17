import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function worldCase(suffix: string) {
  const request = buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    `request.deepseek.world.${suffix}`,
    'liu-bei',
  );
  const action = request.allowedActions.find(
    (candidate) =>
      candidate.allowedLocationIds.length === 0 && candidate.presentation === 'stage_direction',
  )!;
  return { request, action };
}

function proposal(actionTag: string, emotionalState: string, screenplay: readonly unknown[]) {
  return {
    actionTag,
    screenplay,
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
    completedActionTag: null,
  };
}

function validStageDirection() {
  return [
    {
      stageDirection: { phase: 'current_scene', text: '刘备核对了随行准备。' },
    },
  ];
}

function providerWith(
  fetcher: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });
}

const SEMANTIC_SCREENPLAY = [
  {
    stageDirection: {
      phase: 'current_scene',
      text: '刘备勒马转向亲卫，抬手示意。',
      visualHint: '近景',
    },
    actorDialogue: null,
    displayHint: 'brief',
  },
  {
    actorDialogue: {
      phase: 'current_scene',
      addressedCharacterIds: ['player'],
      text: '你随我近前观阵。',
    },
  },
  {
    stageDirection: {
      phase: 'current_scene',
      text: '军旗上写着“刘”字，旗面下垂：风势正弱。',
    },
  },
  {
    ambientVoice: {
      phase: 'current_scene',
      sourceLabel: '阵前军士',
      text: '旗脚留神！',
    },
  },
];

const EXPECTED_SEMANTIC_BEATS = [
  {
    kind: 'stage_direction',
    phase: 'current_scene',
    text: '刘备勒马转向亲卫，抬手示意。',
  },
  {
    kind: 'dialogue',
    phase: 'current_scene',
    speakerId: 'liu-bei',
    addressedCharacterIds: ['player'],
    text: '你随我近前观阵。',
  },
  {
    kind: 'stage_direction',
    phase: 'current_scene',
    text: '军旗上写着“刘”字，旗面下垂：风势正弱。',
  },
  {
    kind: 'ambient_voice',
    phase: 'current_scene',
    sourceLabel: '阵前军士',
    text: '旗脚留神！',
  },
];

describe('DeepSeek semantic screenplay slots', () => {
  it('normalizes ordered slots without inspecting Chinese punctuation or harmless fields', async () => {
    const { request, action } = worldCase('semantic-screenplay');
    const fetcher = vi.fn(async () =>
      response(proposal(action.actionTag, request.actor.emotionalState, SEMANTIC_SCREENPLAY)),
    );

    const result = await providerWith(fetcher).evolveWorld(request, new AbortController().signal);

    expect(result).toMatchObject({
      beats: EXPECTED_SEMANTIC_BEATS,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('uses the existing repair only when one item fills multiple known slots', async () => {
    const { request, action } = worldCase('ambiguous-screenplay-slot');
    const ambiguous = [
      {
        stageDirection: { phase: 'current_scene', text: '刘备抬手。' },
        actorDialogue: {
          phase: 'current_scene',
          addressedCharacterIds: [],
          text: '且慢。',
        },
      },
    ];
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response(proposal(action.actionTag, request.actor.emotionalState, ambiguous)),
      )
      .mockResolvedValueOnce(
        response(proposal(action.actionTag, request.actor.emotionalState, validStageDirection())),
      );

    await expect(
      providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({ actionTag: action.actionTag });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1]![1]!.body)).toContain(
      'must contain exactly one semantic slot',
    );
  });
});
