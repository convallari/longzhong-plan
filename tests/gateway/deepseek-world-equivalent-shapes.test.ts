import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import {
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  buildCampaignWorldEvolutionRequest,
  createCampaignWorldInitialState,
} from '../../packages/game-domain/src/index';

function response(content: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function bareBeforeWorldProposal(
  actionTag: string,
  before: unknown = [
    {
      stageDirection: {
        depictedCharacterIds: [],
        text: '新野城外，曹仁军阵横列于前。轻兵与小旗刚刚换过位置，中军大旗却纹丝不动。',
      },
    },
  ],
) {
  return {
    actionTag,
    scene: {
      worldActionResult: {
        status: 'success',
        before,
        result: [
          {
            stageDirection: {
              depictedCharacterIds: ['xu-shu'],
              text: '徐庶勒马，先看中军大旗，又看粮车重辙，最后落回两处营门。',
            },
          },
          {
            characterDialogue: {
              speakerId: 'xu-shu',
              addressedCharacterIds: ['liu-bei', 'zhao-yun'],
              text: '轻兵虽已换位，主力尚未显露；眼下只能确认这层虚实。',
            },
          },
        ],
      },
    },
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 0,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '专注而审慎',
    destinationLocationId: null,
  };
}

describe('DeepSeek provider equivalent screenplay shapes', () => {
  it('accepts the complete response shape with structured depiction in one call', async () => {
    const baseRequest = buildCampaignWorldEvolutionRequest(
      createCampaignWorldInitialState(),
      'request.deepseek.world.bare-before',
      'xu-shu',
    );
    const request = parseAiWorldEvolutionRequest({
      ...baseRequest,
      allowedActions: [
        {
          actionTag: 'world-action.test.observe-current-scene',
          kind: 'observe',
          presentation: 'stage_direction',
          completion: 'open',
          description: '形成一个可见的现场观察结果。',
          allowedLocationIds: [],
        },
      ],
    });
    const action = request.allowedActions[0]!;
    const fetcher = vi.fn(async () => response(bareBeforeWorldProposal(action.actionTag)));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      actionTag: action.actionTag,
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        { kind: 'stage_direction', phase: 'current_scene' },
        { kind: 'stage_direction', phase: 'action_result' },
        { kind: 'dialogue', phase: 'action_result', speakerId: 'xu-shu' },
      ],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek provider legacy equivalent scene shapes', () => {
  it.each([
    [
      'legacy-generic-screenplay',
      (proposal: ReturnType<typeof bareBeforeWorldProposal>) => ({
        status: 'success',
        screenplay: proposal.scene.worldActionResult.result,
      }),
    ],
    [
      'duplicated-outer-status',
      (proposal: ReturnType<typeof bareBeforeWorldProposal>) => ({
        status: 'success',
        worldActionResult: proposal.scene.worldActionResult,
      }),
    ],
    [
      'legacy-flat-world-action-result',
      (proposal: ReturnType<typeof bareBeforeWorldProposal>) => proposal.scene.worldActionResult,
    ],
  ])('normalizes %s by the selected action without a repair call', async (_label, sceneFor) => {
    const baseRequest = buildCampaignWorldEvolutionRequest(
      createCampaignWorldInitialState(),
      `request.deepseek.world.equivalent-${_label}`,
      'xu-shu',
    );
    const request = parseAiWorldEvolutionRequest({
      ...baseRequest,
      allowedActions: [
        {
          actionTag: 'world-action.test.observe-equivalent-scene',
          kind: 'observe',
          presentation: 'stage_direction',
          completion: 'open',
          description: '形成一个可见的现场观察结果。',
          allowedLocationIds: [],
        },
      ],
    });
    const action = request.allowedActions[0]!;
    const proposal = bareBeforeWorldProposal(action.actionTag);
    const fetcher = vi.fn(async () => response({ ...proposal, scene: sceneFor(proposal) }));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    const result = parseAiWorldEvolutionResponse(
      await provider.evolveWorld(request, new AbortController().signal),
    );
    expect(result).toMatchObject({
      actionTag: action.actionTag,
      resolution: { kind: 'world_action_result', status: 'success' },
    });
    expect(result.beats).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'stage_direction', phase: 'action_result' }),
        expect.objectContaining({
          kind: 'dialogue',
          phase: 'action_result',
          speakerId: 'xu-shu',
        }),
      ]),
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek provider blank optional screenplay', () => {
  it('accepts a blank optional before screenplay without a repair request', async () => {
    const baseRequest = buildCampaignWorldEvolutionRequest(
      createCampaignWorldInitialState(),
      'request.deepseek.world.empty-before',
      'xu-shu',
    );
    const request = parseAiWorldEvolutionRequest({
      ...baseRequest,
      allowedActions: [
        {
          actionTag: 'world-action.test.observe-current-scene',
          kind: 'observe',
          presentation: 'stage_direction',
          completion: 'open',
          description: '形成一个可见的现场观察结果。',
          allowedLocationIds: [],
        },
      ],
    });
    const action = request.allowedActions[0]!;
    const fetcher = vi.fn(async () => response(bareBeforeWorldProposal(action.actionTag, '')));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'world-model',
      fetcher,
    });

    await expect(
      provider.evolveWorld(request, new AbortController().signal),
    ).resolves.toMatchObject({
      actionTag: action.actionTag,
      resolution: { kind: 'world_action_result', status: 'success' },
      beats: [
        { kind: 'stage_direction', phase: 'action_result' },
        { kind: 'dialogue', phase: 'action_result', speakerId: 'xu-shu' },
      ],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
