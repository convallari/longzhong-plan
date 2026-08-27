import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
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

function proposal(
  request: AiWorldEvolutionRequest,
  screenplay: readonly unknown[],
  kind: 'scene' | 'world' = 'world',
) {
  const action = request.allowedActions.find((candidate) =>
    kind === 'scene'
      ? candidate.actionTag === 'world-action.act3.respond-to-player'
      : candidate.presentation === 'stage_direction' && candidate.allowedLocationIds.length === 0,
  )!;
  return {
    actionTag: action.actionTag,
    scene:
      kind === 'scene'
        ? { sceneResponse: { status: 'success', screenplay } }
        : { worldActionResult: { status: 'success', before: [], result: screenplay } },
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
  };
}

function providerWith(fetcher: typeof fetch) {
  return createDeepSeekProvider({
    baseUrl: 'https://api.example.test/v1',
    apiKey: 'secret-key',
    model: 'world-model',
    fetcher,
  });
}

function worldRequest(suffix: string) {
  return buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    `request.deepseek.world.${suffix}`,
    'liu-bei',
  );
}

function legacyConflictRequest() {
  const base = buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    'request.deepseek.world.audience-repair',
    'liu-bei',
    '主公为何求贤？',
  );
  return parseAiWorldEvolutionRequest({
    ...base,
    visibleEvents: [
      {
        eventId: 'event.world.legacy-prose-conflict',
        actorId: 'liu-bei',
        kind: 'npc_action',
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            depictedCharacterIds: [],
            text: '旧自由叙述错误地写着孙乾立于马后。',
          },
        ],
      },
    ],
  });
}

function dialogue(request: AiWorldEvolutionRequest, addressedCharacterIds: readonly string[]) {
  return [
    {
      characterDialogue: {
        speakerId: request.actor.characterId,
        addressedCharacterIds,
        text: '我听见了。',
      },
    },
  ];
}

describe('DeepSeek stage depiction contract', () => {
  it('repairs a stage direction that omitted depicted character IDs', async () => {
    const request = worldRequest('stage-direction-depicted-characters');
    const validStage = [
      {
        stageDirection: {
          depictedCharacterIds: [request.actor.characterId],
          text: '刘备核对了随行准备。',
        },
      },
    ];
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response(proposal(request, [{ stageDirection: { text: '旧形状。' } }])),
      )
      .mockResolvedValueOnce(response(proposal(request, validStage)));

    await expect(
      providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      beats: [expect.objectContaining({ depictedCharacterIds: [request.actor.characterId] })],
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1]![1]!.body)).toContain('depictedCharacterIds');
  });

  it('does not silently normalize a legacy text-only stage object', async () => {
    const request = worldRequest('text-only-stage-direction-object');
    const validStage = [
      {
        stageDirection: {
          depictedCharacterIds: [request.actor.characterId],
          text: '刘备驻马回望阵前未动的辎重。',
        },
      },
    ];
    const baseProposal = proposal(request, validStage);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        response({
          ...baseProposal,
          scene: {
            worldActionResult: {
              ...baseProposal.scene.worldActionResult,
              before: '旧形状。',
            },
          },
        }),
      )
      .mockResolvedValueOnce(response(baseProposal));

    const result = parseAiWorldEvolutionResponse(
      await providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    );

    expect(result.beats).toMatchObject([
      { kind: 'stage_direction', depictedCharacterIds: [request.actor.characterId] },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[1]![1]!.body)).toContain('worldActionResult.before');
  });
});

describe('DeepSeek authoritative presence repair', () => {
  it('overrides a contradictory legacy prose event with exact legal IDs', async () => {
    const request = legacyConflictRequest();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(proposal(request, dialogue(request, ['sun-qian']), 'scene')))
      .mockResolvedValueOnce(response(proposal(request, dialogue(request, []), 'scene')));

    await expect(
      providerWith(fetcher).evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({ beats: expect.any(Array) });

    const repairBody = String(fetcher.mock.calls[1]![1]!.body);
    const messages = JSON.parse(repairBody).messages as Array<{ content: string }>;
    const repairInstruction = messages.at(-1)?.content ?? '';
    for (const expected of ['sun-qian', 'liu-bei', 'zhang-fei', 'player']) {
      expect(repairInstruction).toContain(expected);
    }
    expect(repairInstruction).toContain('即使旧visibleEvents的自由文字暗示其他人物在场');
  });
});
