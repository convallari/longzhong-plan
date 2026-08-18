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
    screenplay,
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
      phase: 'current_scene',
      text: '刘备勒马转向亲卫，抬手示意。',
      visualHint: '近景',
    },
    characterDialogue: null,
    displayHint: 'brief',
  },
  {
    characterDialogue: {
      phase: 'current_scene',
      speakerId: 'liu-bei',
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

  it('keeps free narration while normalizing dialogue from multiple approved characters', async () => {
    const { request, action } = worldCase('multi-character-screenplay');
    const supportingId = request.supportingActors?.[0]?.actor.characterId;
    if (supportingId === undefined) throw new Error('Expected one approved supporting actor');
    const screenplay = [
      {
        stageDirection: {
          phase: 'current_scene',
          text: '赵云握枪的手紧了紧，目光从阵门移向军师。',
        },
      },
      {
        characterDialogue: {
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [supportingId],
          text: '阵门既明，末将请命。',
        },
      },
      {
        characterDialogue: {
          phase: 'current_scene',
          speakerId: supportingId,
          addressedCharacterIds: [request.actor.characterId],
          text: '好，我以旗号指引。',
        },
      },
    ];
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, screenplay),
        supportingActorUpdates: [
          {
            actorId: supportingId,
            interactionObligationResolution: null,
            evidence: [],
            beliefUpdates: [],
            knowledgeUpdates: [],
            intentionUpdates: [],
            commitmentUpdates: [],
            matterUpdates: [],
            relationshipAttitudeUpdate: null,
            emotionalState: request.supportingActors?.[0]?.actor.emotionalState,
          },
        ],
      }),
    );

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.beats.map((beat) => beat.kind)).toEqual([
      'stage_direction',
      'dialogue',
      'dialogue',
    ]);
    expect(result.beats[0]?.text).toContain('目光从阵门移向军师');
    expect(result.beats[2]).toMatchObject({ speakerId: supportingId });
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
          phase: 'current_scene',
          text: '两人一同转向阵门核验旗号。',
        },
      },
      {
        characterDialogue: {
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: [supporting.actor.characterId],
          text: '阵门既明，请按旗号接应。',
        },
      },
      {
        characterDialogue: {
          phase: 'current_scene',
          speakerId: supporting.actor.characterId,
          addressedCharacterIds: [request.actor.characterId],
          text: '好，我以旗号指引。',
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
      nextDecisionInMs: 45_000,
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
              phase: 'current_scene',
              speakerId: supporting.actor.characterId,
              addressedCharacterIds: [request.actor.characterId],
              text: '旗号已经看清。',
            },
          },
          ...validStageDirection(),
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
          speechAct: null,
          playerNeedsOrientation: false,
          focusEventId: 'event.deepseek.supporting.root',
        },
      },
      ...(request.supportingActors?.slice(1) ?? []),
    ];
    const fetcher = vi.fn(async () =>
      response({
        ...proposal(action.actionTag, request.actor.emotionalState, [
          {
            characterDialogue: {
              phase: 'current_scene',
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
              phase: 'current_scene',
              text: '两人一同转向阵门核验旗号。',
            },
          },
          {
            characterDialogue: {
              phase: 'current_scene',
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
        stageDirection: { phase: 'current_scene', text: '刘备抬手。' },
        characterDialogue: {
          phase: 'current_scene',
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
