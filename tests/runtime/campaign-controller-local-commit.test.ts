import { describe, expect, it } from 'vitest';

import { CampaignWorldController } from '../../apps/game-web/src/controller';
import {
  stableId,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort } from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi } from './support/game-web-world-session-support';

class LocallyRejectedCampaignWorldAi extends AcceptingWorldAi {
  override async evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    const response = await super.evolveWorld(request);
    if (request.playerInput === undefined) return response;
    return { ...response, actionTag: 'world-action.campaign.not-allowed-here' };
  }
}

class LocallyRejectedArbitrationAi extends AcceptingWorldAi {
  arbitrationRequestCount = 0;

  override async arbitrateScene(
    request: AiSceneArbitrationRequest,
  ): Promise<AiSceneArbitrationResponse> {
    this.arbitrationRequestCount += 1;
    const response = await super.arbitrateScene(request);
    return { ...response, basedOnRevision: response.basedOnRevision + 1 };
  }
}

function controllerWith(worldAi: AcceptingWorldAi) {
  let command = 0;
  let request = 0;
  return new CampaignWorldController(
    new MemoryWorldSavePort(),
    { nowMs: () => 10_000 + command },
    () => stableId.command(`command.controller.local-commit.${++command}`),
    () => stableId.request(`request.controller.local-commit.${++request}`),
    worldAi,
  );
}

describe('campaign deterministic local commit failures', () => {
  it('does not resend a response rejected by world commit', async () => {
    const ai = new LocallyRejectedCampaignWorldAi();
    const controller = controllerWith(ai);
    await controller.startNew(stableId.saveSlot('slot.controller.local-world-rejection'));
    await controller.openAct();

    const interaction = await controller.recordPlayerInput('主公，我先说明自己的判断。');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'deterministic local commit',
    );

    expect(ai.requests.filter((request) => request.playerInput !== undefined)).toHaveLength(1);
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      pauseReason: 'invalid_proposal',
      interactionStage: 'awaiting_reactions',
    });
  });

  it('does not resend an arbitration rejected by local commit', async () => {
    const ai = new LocallyRejectedArbitrationAi();
    const controller = controllerWith(ai);
    await controller.startNew(stableId.saveSlot('slot.controller.local-arbitration-rejection'));

    const interaction = await controller.recordPlayerInput('我先问清眼前之事。');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'deterministic local commit',
    );

    expect(ai.arbitrationRequestCount).toBe(1);
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      pauseReason: 'invalid_arbitration',
      interactionStage: 'awaiting_arbitration',
    });
  });
});
