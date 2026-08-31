import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { createAiGatewayHandler, type AiGatewayProvider } from '../../apps/ai-gateway/src/index';
import {
  HttpCampaignActionEvidencePort,
  UnavailableCampaignActionEvidencePort,
} from '../../apps/game-web/src/ai/http-campaign-action-evidence-port';
import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  parseCampaignEvidenceAssessmentRequest,
} from '../../packages/contracts/src/index';

const request = parseCampaignEvidenceAssessmentRequest({
  contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  requestId: 'request.campaign-evidence.act1.1',
  worldRevision: 12,
  interactionId: 'interaction.campaign.act1.1',
  actId: 'act1.xinye-trial',
  sceneId: 'scene.act1.verify-gate',
  subjectEventIds: ['event.campaign.act1.player.1', 'event.campaign.act1.guard-response.1'],
  playerEventId: 'event.campaign.act1.player.1',
  playerInputKind: 'player_action',
  interactionResultEventIds: ['event.campaign.act1.guard-response.1'],
  dutyIds: ['duty.act1.verify-gate'],
  objective: '核验阵门现场并把观察结果如实带回。',
  dutyBoundary: '只报告亲眼所见，不替主将下令，也不宣称胜负。',
  visibleSourceEventIds: ['event.campaign.act1.player.1', 'event.campaign.act1.guard-response.1'],
  visibleSources: [
    {
      eventId: 'event.campaign.act1.player.1',
      actorId: 'player',
      role: 'player_input',
      text: '我沿阵门查过三处木栅，西侧插销松了；我只报亲眼所见。',
    },
    {
      eventId: 'event.campaign.act1.guard-response.1',
      actorId: 'gate-guard',
      role: 'interaction_result',
      text: '守门军士复核西侧木栅后，确认插销确有松动。',
    },
  ],
  repairOfRequestId: null,
});

const validProviderResponse = {
  contractVersion: request.contractVersion,
  requestId: request.requestId,
  basedOnRevision: request.worldRevision,
  interactionId: request.interactionId,
  claims: [
    {
      category: 'observation',
      level: 'reliable',
      dutyRelevance: 'direct',
      sourceEventIds: ['event.campaign.act1.player.1', 'event.campaign.act1.guard-response.1'],
      rationale: '亲卫核验了阵门可见状况，并明确限定为亲眼所见。',
      remediationNeeded: false,
    },
  ],
  noClaimReason: null,
  noClaimOutcome: null,
  personalCost: null,
};

const historicalContextRequest = parseCampaignEvidenceAssessmentRequest({
  ...request,
  requestId: 'request.campaign-evidence.act1.historical-context',
  worldRevision: 13,
  interactionId: 'interaction.campaign.act1.current',
  subjectEventIds: ['event.campaign.act1.player.current'],
  playerEventId: 'event.campaign.act1.player.current',
  playerInputKind: 'player_utterance',
  interactionResultEventIds: [],
  visibleSourceEventIds: [
    'event.campaign.act1.player.previous',
    'event.campaign.act1.player.current',
  ],
  visibleSources: [
    {
      eventId: 'event.campaign.act1.player.previous',
      actorId: 'player',
      role: 'context',
      text: '此前已经完成过另一项传令。',
    },
    {
      eventId: 'event.campaign.act1.player.current',
      actorId: 'player',
      role: 'player_input',
      text: '本次把再探博望的命令原样传给斥候。',
    },
  ],
});

function evidenceClaim(sourceEventIds: readonly string[], rationale: string) {
  return {
    category: 'communication',
    level: 'reliable',
    dutyRelevance: 'direct',
    sourceEventIds,
    rationale,
    remediationNeeded: false,
  };
}

function gatewayProvider(
  response: unknown,
  assess = vi.fn(async () => response),
): AiGatewayProvider {
  return {
    summarize: async () => ({}),
    arbitrateScene: async () => ({}),
    evolveWorld: async () => ({}),
    assessCampaignActionEvidence: assess,
  };
}

describe('campaign action evidence gateway', () => {
  it('strictly validates and idempotently serves the independent assessment route', async () => {
    const assess = vi.fn(async () => validProviderResponse);
    const handler = createAiGatewayHandler({
      provider: gatewayProvider(validProviderResponse, assess),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });

    const call = () =>
      handler(
        new Request('http://gateway.local/v1/ai/campaign-action-evidence', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
          body: JSON.stringify(request),
        }),
      );
    const first = await call();
    const second = await call();

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await first.json()).toEqual(validProviderResponse);
    expect(await second.json()).toEqual(validProviderResponse);
    expect(assess).toHaveBeenCalledTimes(1);
  });

  it('rejects provider output that smuggles a metric or numerical effect into a claim', async () => {
    const handler = createAiGatewayHandler({
      provider: gatewayProvider({
        ...validProviderResponse,
        claims: [{ ...validProviderResponse.claims[0], metricId: 'coordination', delta: 8 }],
      }),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/campaign-action-evidence', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(request),
      }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: { code: 'invalid_provider_response' } });
  });

  it('rejects a request that adds a hidden route or policy menu', async () => {
    const assess = vi.fn(async () => validProviderResponse);
    const handler = createAiGatewayHandler({
      provider: gatewayProvider(validProviderResponse, assess),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/campaign-action-evidence', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify({ ...request, offeredPolicies: ['route.verify-gate'] }),
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'invalid_request' } });
    expect(assess).not.toHaveBeenCalled();
  });
});

describe('DeepSeek campaign action evidence provider', () => {
  it('asks only for qualitative sourced evidence and validates the returned JSON', async () => {
    const fetcher = vi.fn<typeof fetch>(async (input, init) => {
      void input;
      void init;
      return Promise.resolve(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: validProviderResponse.claims,
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'evidence-model',
      fetcher,
    });

    await expect(
      provider.assessCampaignActionEvidence!(request, new AbortController().signal),
    ).resolves.toEqual(validProviderResponse);
    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('不得选择或建议任何路线、选项、策略');
    expect(body).toContain('不得输出指标ID、指标数值、数值变化、胜负');
    expect(body).toContain('只返回JSON字段claims,noClaimReason,noClaimOutcome,personalCost');
    expect(body).toContain('NPC的回答不能反向把玩家的提问或附和变成职责贡献');
    expect(body).not.toContain('offeredPolicies');
    const providerRequest = JSON.parse(body) as {
      messages: readonly { readonly role: string; readonly content: string }[];
    };
    const userMessage = providerRequest.messages.find((message) => message.role === 'user');
    expect(userMessage).toBeDefined();
    const assessmentInput = JSON.parse(userMessage!.content) as {
      visibleSources: readonly { eventId: string; actorId: string; role: string; text: string }[];
    };
    expect(assessmentInput.visibleSources).toEqual(request.visibleSources);
    expect(userMessage!.content).toContain('我只报亲眼所见');
    expect(userMessage!.content).toContain('确认插销确有松动');
  });
});

describe('DeepSeek campaign action evidence remediation repair', () => {
  it('repairs a first-pass remediation label when there is no prior failure reference', async () => {
    const invalidRemediation = {
      claims: [
        {
          category: 'remediation',
          level: 'clear_failure',
          dutyRelevance: 'overreach',
          sourceEventIds: request.subjectEventIds,
          rationale: '亲卫越过军令贸然冲阵，未能达成目标。',
          remediationNeeded: true,
        },
      ],
      noClaimReason: null,
      noClaimOutcome: null,
      personalCost: null,
    };
    const repairedRestraintFailure = {
      ...invalidRemediation,
      claims: [{ ...invalidRemediation.claims[0], category: 'restraint' }],
    };
    const providerReply = (content: unknown) =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(providerReply(invalidRemediation))
      .mockResolvedValueOnce(providerReply(repairedRestraintFailure));
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'evidence-model',
      fetcher,
    });

    await expect(
      provider.assessCampaignActionEvidence!(request, new AbortController().signal),
    ).resolves.toMatchObject({ claims: [{ category: 'restraint', level: 'clear_failure' }] });
    expect(fetcher).toHaveBeenCalledTimes(2);
    const initialBody = String(fetcher.mock.calls[0]![1]!.body);
    const repairBody = String(fetcher.mock.calls[1]![1]!.body);
    expect(initialBody).toContain('repairOfRequestId=null');
    expect(initialBody).toContain('overreach只能填写在dutyRelevance');
    expect(repairBody).toContain('remediation');
    expect(repairBody).toContain('prior failure');
  });
});

describe('DeepSeek campaign action evidence subject scoping', () => {
  it('discards a clearly historical claim when the same response contains one current claim', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      evidenceClaim(
                        ['event.campaign.act1.player.previous'],
                        '此前另一项传令形成了沟通贡献。',
                      ),
                      evidenceClaim(
                        ['event.campaign.act1.player.current'],
                        '本次传令形成了当前互动的沟通贡献。',
                      ),
                    ],
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'evidence-model',
      fetcher,
    });

    await expect(
      provider.assessCampaignActionEvidence!(
        historicalContextRequest,
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({
      claims: [
        {
          sourceEventIds: ['event.campaign.act1.player.current'],
          rationale: '本次传令形成了当前互动的沟通贡献。',
        },
      ],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe('DeepSeek campaign action evidence repair scoping', () => {
  it('names the current subject IDs when repairing evidence that only cites history', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      evidenceClaim(
                        ['event.campaign.act1.player.previous'],
                        '此前另一项传令形成了沟通贡献。',
                      ),
                    ],
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      evidenceClaim(
                        ['event.campaign.act1.player.current'],
                        '本次传令形成了当前互动的沟通贡献。',
                      ),
                    ],
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'evidence-model',
      fetcher,
    });

    await expect(
      provider.assessCampaignActionEvidence!(
        historicalContextRequest,
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({
      claims: [{ sourceEventIds: ['event.campaign.act1.player.current'] }],
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    const repairBody = JSON.parse(String(fetcher.mock.calls[1]![1]!.body)) as {
      messages: readonly { readonly role: string; readonly content: string }[];
    };
    const repairInstruction = repairBody.messages.at(-1)?.content ?? '';
    expect(repairInstruction).toContain('subjectEventIds=[event.campaign.act1.player.current]');
    expect(repairInstruction).toContain('visibleSources中的其他历史事件只能作为上下文');
  });
});

describe('DeepSeek campaign action evidence ambiguity', () => {
  it('does not locally choose between two competing claims about the current interaction', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      evidenceClaim(
                        ['event.campaign.act1.player.current'],
                        '本次传令形成了可靠沟通。',
                      ),
                      {
                        ...evidenceClaim(
                          ['event.campaign.act1.player.current'],
                          '本次传令只形成有限效果。',
                        ),
                        level: 'limited_effective',
                      },
                    ],
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      evidenceClaim(
                        ['event.campaign.act1.player.current'],
                        '本次传令形成了可靠沟通。',
                      ),
                    ],
                    noClaimReason: null,
                    noClaimOutcome: null,
                    personalCost: null,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'evidence-model',
      fetcher,
    });

    await expect(
      provider.assessCampaignActionEvidence!(
        historicalContextRequest,
        new AbortController().signal,
      ),
    ).resolves.toMatchObject({ claims: [{ level: 'reliable' }] });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe('browser campaign action evidence ports', () => {
  it('posts to the dedicated gateway route and parses the bound response', async () => {
    const fetcher = vi.fn(async () =>
      Promise.resolve(
        new Response(JSON.stringify(validProviderResponse), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    const port = new HttpCampaignActionEvidencePort('https://gateway.example.test', fetcher);

    await expect(port.assess(request)).resolves.toEqual(validProviderResponse);
    expect(fetcher).toHaveBeenCalledWith(
      'https://gateway.example.test/v1/ai/campaign-action-evidence',
      expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
    );
  });

  it('fails explicitly when live assessment is unavailable', async () => {
    const port = new UnavailableCampaignActionEvidencePort();
    await expect(port.assess()).rejects.toThrow('unavailable');
  });
});
