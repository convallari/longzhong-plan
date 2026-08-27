import { describe, expect, it } from 'vitest';

import { CampaignWorldController } from '../../apps/game-web/src/controller';
import {
  stableId,
  type CampaignActionEvidencePort,
  type CampaignEvidenceAssessmentRequest,
  type CampaignEvidenceAssessmentResponse,
  type NarrativeSummaryPort,
} from '../../packages/contracts/src/index';
import { MemoryWorldSavePort } from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi } from './support/game-web-world-session-support';

class LocallyRejectedEvidencePort implements CampaignActionEvidencePort {
  readonly requests: CampaignEvidenceAssessmentRequest[] = [];

  assess(request: CampaignEvidenceAssessmentRequest): Promise<CampaignEvidenceAssessmentResponse> {
    this.requests.push(request);
    return Promise.resolve({
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [
        {
          category: 'remediation',
          level: 'clear_failure',
          dutyRelevance: 'overreach',
          sourceEventIds: request.subjectEventIds,
          rationale: '这项首次发生的越界行动被错误标成了补救。',
          remediationNeeded: true,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    });
  }
}

function controllerWith(evidencePort: CampaignActionEvidencePort): CampaignWorldController {
  let command = 0;
  let request = 0;
  const unusedSummaryPort: NarrativeSummaryPort = {
    summarize: () => Promise.reject(new Error('Summary is not used by this test')),
  };
  return new CampaignWorldController(
    new MemoryWorldSavePort(),
    { nowMs: () => 10_000 + command },
    () => stableId.command(`command.evidence-rejection.${++command}`),
    () => stableId.request(`request.evidence-rejection.${++request}`),
    new AcceptingWorldAi(),
    unusedSummaryPort,
    evidencePort,
  );
}

describe('campaign evidence commit rejection', () => {
  it('does not blindly repeat an AI request after deterministic local rejection', async () => {
    const evidence = new LocallyRejectedEvidencePort();
    const controller = controllerWith(evidence);
    await controller.startNew(stableId.saveSlot('slot.controller.evidence-commit-rejected'));
    const interaction = await controller.recordPlayerInput('我越过军令独自冲阵。');

    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      /remediation.*prior failure/i,
    );
    expect(evidence.requests).toHaveLength(1);
    expect(controller.snapshot().paused).toBe(true);
  });
});
