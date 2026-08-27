import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  parseCampaignEvidenceAssessmentRequest,
  parseCampaignEvidenceAssessmentResponse,
} from '../../packages/contracts/src/index';

function requestInput() {
  return {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: 'request.campaign-evidence.1',
    worldRevision: 17,
    interactionId: 'interaction.world.15',
    actId: 'act1.xinye-trial',
    sceneId: 'scene.act1.verify-formation',
    subjectEventIds: ['event.world.15', 'event.world.16'],
    playerEventId: 'event.world.15',
    playerInputKind: 'player_action',
    interactionResultEventIds: ['event.world.16'],
    dutyIds: ['duty.act1.field-verification'],
    objective: '核验眼前军情，并按自己的判断说明或采取行动。',
    dutyBoundary: '可以观察、报告和执行亲卫职责，不得替军师下令或夺取主将战功。',
    visibleSourceEventIds: ['event.world.15', 'event.world.16'],
    visibleSources: [
      {
        eventId: 'event.world.15',
        actorId: 'player',
        role: 'player_input',
        text: '我先沿阵门逐处查看，只把亲眼所见的缺口报回。',
      },
      {
        eventId: 'event.world.16',
        actorId: 'xu-shu',
        role: 'interaction_result',
        text: '徐庶核过所报方位，确认这份观察有现场依据。',
      },
    ],
    repairOfRequestId: null,
  } as const;
}

describe('campaign evidence assessment contract', () => {
  it('accepts one qualitative claim grounded in offered visible events', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    expect(request.visibleSources[0]).toEqual({
      eventId: 'event.world.15',
      actorId: 'player',
      role: 'player_input',
      text: '我先沿阵门逐处查看，只把亲眼所见的缺口报回。',
    });
    expect(
      parseCampaignEvidenceAssessmentResponse(request, {
        contractVersion: request.contractVersion,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        interactionId: request.interactionId,
        claims: [
          {
            category: 'observation',
            level: 'reliable',
            dutyRelevance: 'direct',
            sourceEventIds: ['event.world.15', 'event.world.16'],
            rationale: '亲卫先说明核验动作，徐庶随后确认这项报告有现场根据。',
            remediationNeeded: false,
          },
        ],
        noClaimReason: null,
        noClaimOutcome: null,
        personalCost: null,
      }).claims,
    ).toEqual([
      expect.objectContaining({
        category: 'observation',
        level: 'reliable',
      }),
    ]);
  });

  it('allows no contribution only with an explicit explanation', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    expect(
      parseCampaignEvidenceAssessmentResponse(request, {
        contractVersion: request.contractVersion,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        interactionId: request.interactionId,
        claims: [],
        noClaimReason: '这句话只是在询问，没有描述已经执行的职责行动。',
        noClaimOutcome: 'attempted_no_effect',
        personalCost: null,
      }).noClaimReason,
    ).toContain('没有描述');
  });
});

describe('campaign evidence assessment authority', () => {
  it('rejects unknown categories, unsupported critical claims and invented sources', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    const response = (category: string, level: string, sourceEventIds: string[]) => ({
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [
        {
          category,
          level,
          dutyRelevance: 'direct',
          sourceEventIds,
          rationale: '这是一项应由本地验证器拒绝的测试声称。',
          remediationNeeded: false,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    });
    expect(() =>
      parseCampaignEvidenceAssessmentResponse(
        request,
        response('public_victory', 'limited_effective', ['event.world.15']),
      ),
    ).toThrow('category');
    expect(() =>
      parseCampaignEvidenceAssessmentResponse(
        request,
        response('observation', 'critical_contribution', ['event.world.15']),
      ),
    ).toThrow('interaction result');
    expect(() =>
      parseCampaignEvidenceAssessmentResponse(
        request,
        response('observation', 'limited_effective', ['event.reader-only.1']),
      ),
    ).toThrow('visible source');
  });

  it('rejects numerical or settlement authority smuggled in as extra response fields', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    expect(() =>
      parseCampaignEvidenceAssessmentResponse(request, {
        contractVersion: request.contractVersion,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        interactionId: request.interactionId,
        claims: [],
        noClaimReason: '无证据。',
        noClaimOutcome: 'attempted_no_effect',
        personalCost: null,
        metricDelta: 8,
        publicVictory: true,
      }),
    ).toThrow('unknown fields');
  });
});

describe('campaign evidence remediation request binding', () => {
  it('rejects remediation claims unless the request names the prior failure being repaired', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    const remediation = {
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [
        {
          category: 'remediation',
          level: 'limited_effective',
          dutyRelevance: 'direct',
          sourceEventIds: [request.playerEventId, ...request.interactionResultEventIds],
          rationale: '亲卫补正了先前失误留下的影响。',
          remediationNeeded: false,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    };

    expect(() => parseCampaignEvidenceAssessmentResponse(request, remediation)).toThrow(
      /remediation.*prior failure/i,
    );

    const repairRequest = parseCampaignEvidenceAssessmentRequest({
      ...requestInput(),
      requestId: 'request.campaign-evidence.repair.1',
      repairOfRequestId: 'request.campaign-evidence.failure.1',
    });
    expect(
      parseCampaignEvidenceAssessmentResponse(repairRequest, {
        ...remediation,
        requestId: repairRequest.requestId,
        basedOnRevision: repairRequest.worldRevision,
        interactionId: repairRequest.interactionId,
      }).claims[0]?.category,
    ).toBe('remediation');
  });
});

describe('campaign evidence action result and personal cost', () => {
  it('requires an explicit interaction result before an action can become evidence or cost', () => {
    const request = parseCampaignEvidenceAssessmentRequest(requestInput());
    const withoutResult = {
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [
        {
          category: 'observation',
          level: 'reliable',
          dutyRelevance: 'direct',
          sourceEventIds: [request.playerEventId],
          rationale: '玩家说自己已经核验，但没有引用实际行动结果。',
          remediationNeeded: false,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    };
    expect(() => parseCampaignEvidenceAssessmentResponse(request, withoutResult)).toThrow(
      /interaction result/i,
    );

    expect(
      parseCampaignEvidenceAssessmentResponse(request, {
        ...withoutResult,
        claims: [],
        noClaimReason: '核验尝试没有形成可验证结果。',
        noClaimOutcome: 'attempted_no_effect',
        personalCost: {
          severity: 'meaningful',
          sourceEventIds: [request.playerEventId, ...request.interactionResultEventIds],
          rationale: '核验惊动了门前守军，亲卫失去了继续隐蔽观察的机会。',
        },
      }).personalCost,
    ).toEqual({
      severity: 'meaningful',
      sourceEventIds: ['event.world.15', 'event.world.16'],
      rationale: '核验惊动了门前守军，亲卫失去了继续隐蔽观察的机会。',
    });
  });
});

describe('campaign evidence source integrity', () => {
  it('requires unique visible source texts bound one-to-one and in order with offered IDs', () => {
    const input = requestInput();
    expect(() =>
      parseCampaignEvidenceAssessmentRequest({
        ...input,
        visibleSources: [...input.visibleSources].reverse(),
      }),
    ).toThrow('must match visibleSourceEventIds in order');
    expect(() =>
      parseCampaignEvidenceAssessmentRequest({
        ...input,
        visibleSourceEventIds: ['event.world.15', 'event.world.15'],
        visibleSources: [input.visibleSources[0], input.visibleSources[0]],
      }),
    ).toThrow('must be unique');
    expect(() =>
      parseCampaignEvidenceAssessmentRequest({
        ...input,
        visibleSources: [
          { ...input.visibleSources[0], text: '甲'.repeat(3_001) },
          input.visibleSources[1],
        ],
      }),
    ).toThrow('1-3000 safe characters');
  });
});
