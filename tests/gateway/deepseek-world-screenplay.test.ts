import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { parseAiWorldEvolutionResponse } from '../../packages/contracts/src/index';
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
    scene: {
      worldActionResult: {
        status: 'success',
        before: [],
        result: screenplay,
      },
    },
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
    destinationLocationId: null,
  };
}

function validStageDirection() {
  return [
    {
      stageDirection: { depictedCharacterIds: ['liu-bei'], text: '刘备核对了随行准备。' },
    },
  ];
}

function neutralSupportingUpdate(actorId: string, emotionalState: string) {
  return {
    actorId,
    interactionObligationResolution: null,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState,
  };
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
      depictedCharacterIds: ['liu-bei', 'player'],
      text: '刘备勒马转向亲卫，抬手示意。',
    },
    characterDialogue: null,
    displayHint: 'brief',
  },
  {
    characterDialogue: {
      speakerId: 'liu-bei',
      addressedCharacterIds: ['player'],
      text: '你随我近前观阵。',
    },
  },
  {
    stageDirection: {
      depictedCharacterIds: [],
      text: '军旗上写着“刘”字，旗面下垂：风势正弱。',
    },
  },
  {
    ambientVoice: {
      sourceLabel: '阵前军士',
      text: '旗脚留神！',
    },
  },
];

const EXPECTED_SEMANTIC_BEATS = [
  {
    kind: 'stage_direction',
    phase: 'action_result',
    depictedCharacterIds: ['liu-bei', 'player'],
    text: '刘备勒马转向亲卫，抬手示意。',
  },
  {
    kind: 'dialogue',
    phase: 'action_result',
    speakerId: 'liu-bei',
    addressedCharacterIds: ['player'],
    text: '你随我近前观阵。',
  },
  {
    kind: 'stage_direction',
    phase: 'action_result',
    depictedCharacterIds: [],
    text: '军旗上写着“刘”字，旗面下垂：风势正弱。',
  },
  {
    kind: 'ambient_voice',
    phase: 'action_result',
    sourceLabel: '阵前军士',
    text: '旗脚留神！',
  },
];

describe('DeepSeek semantic screenplay slots', () => {
  it('normalizes ordered slots without inspecting Chinese punctuation', async () => {
    const { request, action } = worldCase('semantic-screenplay');
    const fetcher = vi.fn(async () =>
      response(proposal(action.actionTag, request.actor.emotionalState, SEMANTIC_SCREENPLAY)),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result).toMatchObject({
      beats: EXPECTED_SEMANTIC_BEATS,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek supporting actor update normalization', () => {
  it('drops untrusted extra fields from supporting actor updates without spending a repair call', async () => {
    const { request, action } = worldCase('supporting-update-extra-fields');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const screenplay = [
      {
        stageDirection: {
          depictedCharacterIds: [request.actor.characterId, supporting.actor.characterId],
          text: '两人一同转向阵门核验旗号。',
        },
      },
      {
        characterDialogue: {
          speakerId: request.actor.characterId,
          addressedCharacterIds: [supporting.actor.characterId],
          text: '阵门既明，请按旗号接应。',
        },
      },
      {
        characterDialogue: {
          speakerId: supporting.actor.characterId,
          addressedCharacterIds: [request.actor.characterId],
          text: '好，我以旗号指引。',
        },
      },
      {
        characterDialogue: {
          speakerId: request.actor.characterId,
          addressedCharacterIds: [supporting.actor.characterId],
          text: '那便照此接应。',
        },
      },
    ];
    const supportingUpdate = {
      actorId: supporting.actor.characterId,
      interactionObligationResolution: null,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: supporting.actor.emotionalState,
      actionTag: action.actionTag,
      destinationLocationId: null,
      nextDecisionInMs: 25_000,
    };
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, screenplay),
        supportingActorUpdates: [supportingUpdate],
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.supportingActorUpdates).toEqual([
      {
        actorId: supporting.actor.characterId,
        interactionObligationResolution: null,
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
        emotionalState: supporting.actor.emotionalState,
      },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek supporting actor update speaker alignment', () => {
  it('drops a primary actor update duplicated into the supporting actor array', async () => {
    const { request, action } = worldCase('primary-update-in-supporting-array');
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, validStageDirection()),
        supportingActorUpdates: [
          neutralSupportingUpdate(request.actor.characterId, request.actor.emotionalState),
        ],
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.supportingActorUpdates).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('drops a state update for an approved supporting actor who did not speak', async () => {
    const { request, action } = worldCase('silent-supporting-update');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, validStageDirection()),
        supportingActorUpdates: [
          neutralSupportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState),
        ],
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.supportingActorUpdates).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('records a speaking supporting actor with no semantic state changes', async () => {
    const { request, action } = worldCase('missing-neutral-supporting-update');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, [
          {
            characterDialogue: {
              speakerId: supporting.actor.characterId,
              addressedCharacterIds: [request.actor.characterId],
              text: '旗号已经看清。',
            },
          },
          ...validStageDirection(),
          {
            characterDialogue: {
              speakerId: request.actor.characterId,
              addressedCharacterIds: [supporting.actor.characterId],
              text: '好，依所见行事。',
            },
          },
        ]),
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.supportingActorUpdates).toEqual([
      neutralSupportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState),
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek supporting actor permission repair', () => {
  it('tells the repair turn to remove a speaking actor effect that was not authorized', async () => {
    const { request, action } = worldCase('supporting-effect-permission-repair');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    expect(supporting.allowedEffects).toEqual([]);
    const screenplay = [
      ...validStageDirection(),
      {
        characterDialogue: {
          speakerId: supporting.actor.characterId,
          addressedCharacterIds: [request.actor.characterId],
          text: '我已看清阵势。',
        },
      },
    ];
    const invalid = {
      ...neutralSupportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState),
      intentionUpdates: [
        {
          intentionId: supporting.actor.intentions[0]!.intentionId,
          summary: supporting.actor.intentions[0]!.summary,
          urgency: supporting.actor.intentions[0]!.urgency,
          status: 'fulfilled',
        },
      ],
    };
    let repairPrompt = '';
    const fetcher = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      if (fetcher.mock.calls.length === 1) {
        return response({
          ...proposal(action.actionTag, request.actor.emotionalState, screenplay),
          supportingActorUpdates: [invalid],
        });
      }
      const body = JSON.parse(String(init?.body)) as {
        messages: readonly { readonly content: string }[];
      };
      repairPrompt = body.messages.at(-1)?.content ?? '';
      return response({
        ...proposal(action.actionTag, request.actor.emotionalState, screenplay),
        supportingActorUpdates: [
          neutralSupportingUpdate(supporting.actor.characterId, supporting.actor.emotionalState),
        ],
      });
    });

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(repairPrompt).toContain(
      `supportingActor(${supporting.actor.characterId}) allowedEffects=[]`,
    );
    expect(repairPrompt).toContain(
      'supportingActorUpdates[0].intentionUpdates[0].status must be active',
    );
    expect(result.supportingActorUpdates?.[0]?.intentionUpdates).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek supporting actor update alignment safety', () => {
  it('drops an unsupported state change for a silent approved actor', async () => {
    const { request, action } = worldCase('silent-supporting-state-change');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, validStageDirection()),
        supportingActorUpdates: [
          {
            ...neutralSupportingUpdate(
              supporting.actor.characterId,
              supporting.actor.emotionalState,
            ),
            emotionalState: '情绪发生变化',
          },
        ],
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.supportingActorUpdates).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does not invent an obligation resolution for a speaking supporting actor', async () => {
    const { request, action } = worldCase('missing-supporting-obligation-resolution');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const supportingActors = [
      {
        ...supporting,
        interaction: {
          interactionId: 'interaction.deepseek.supporting',
          rootEventId: 'event.deepseek.supporting.root',
          role: 'primary' as const,
          reason: 'addressed' as const,
          obligationId: 'obligation.deepseek.supporting',
          obligationKind: 'answer' as const,
        },
      },
      ...(request.supportingActors?.slice(1) ?? []),
    ];
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, [
          {
            characterDialogue: {
              speakerId: supporting.actor.characterId,
              addressedCharacterIds: [request.actor.characterId],
              text: '我已经听见，但此事尚不能答复。',
            },
          },
          ...validStageDirection(),
        ]),
      }),
    );

    await expect(
      providerWith(fetcher).evolveWorld(
        { ...request, supportingActors },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ kind: 'invalid_response' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek supporting actor update safety', () => {
  it('still rejects a supporting actor update that omits required state fields', async () => {
    const { request, action } = worldCase('supporting-update-missing-fields');
    const supporting = request.supportingActors?.[0];
    if (supporting === undefined) throw new Error('Expected one approved supporting actor');
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, [
          {
            stageDirection: {
              depictedCharacterIds: [request.actor.characterId, supporting.actor.characterId],
              text: '两人一同转向阵门核验旗号。',
            },
          },
          {
            characterDialogue: {
              speakerId: supporting.actor.characterId,
              addressedCharacterIds: [request.actor.characterId],
              text: '旗号已经看清。',
            },
          },
        ]),
        supportingActorUpdates: [
          {
            actorId: supporting.actor.characterId,
            interactionObligationResolution: null,
            evidence: [],
            beliefUpdates: [],
            knowledgeUpdates: [],
            intentionUpdates: [],
            commitmentUpdates: [],
            matterUpdates: [],
            relationshipAttitudeUpdate: null,
          },
        ],
      }),
    );

    await expect(
      providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    ).rejects.toMatchObject({ kind: 'invalid_response' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('DeepSeek semantic screenplay repair', () => {
  it('uses the existing repair only when one item fills multiple known slots', async () => {
    const { request, action } = worldCase('ambiguous-screenplay-slot');
    const ambiguous = [
      {
        stageDirection: { text: '刘备抬手。' },
        characterDialogue: {
          speakerId: 'liu-bei',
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
