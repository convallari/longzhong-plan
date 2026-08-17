import { describe, expect, it, vi } from 'vitest';

import { createDeepSeekProvider } from '../../apps/ai-gateway/src/deepseek-provider';
import { createAiGatewayHandler, type AiGatewayProvider } from '../../apps/ai-gateway/src/index';
import { parseNarrativeSummaryRequest } from '../../packages/contracts/src/index';

const request = parseNarrativeSummaryRequest({
  contractVersion: 1,
  requestId: 'request.gateway.summary.act1',
  kind: 'act_recap',
  actId: 'act1.xinye-trial',
  facts: [
    {
      sourceId: 'summary-source.act1.duty',
      category: 'duty_result',
      text: '亲卫核验信号并准确复命。',
      required: true,
    },
    {
      sourceId: 'summary-source.act1.cost',
      category: 'cost',
      text: '阵门仍有一处迟滞。',
      required: true,
    },
  ],
  targetMinChars: 100,
  targetMaxChars: 180,
  style: 'third_person_concise_biography',
});

const prose =
  '无名亲卫随军在新野试锋，先核阵门，又查信号与退路，复命时不夸大所见。交锋既起，他依令协助传递军情，使赵云得以专心破阵；虽有一处阵门迟滞，事后仍据实说明来由。此役未夺名将之功，却留下了可复核的情报与守责记录，也使军中开始留意这名亲卫的稳当。';

function gatewayProvider(summary: unknown): AiGatewayProvider {
  return {
    summarize: async () => summary,
    arbitrateScene: async () => ({}),
    evolveWorld: async () => ({}),
  };
}

function summaryResponse(paragraphs: unknown) {
  return {
    contractVersion: 1,
    requestId: request.requestId,
    paragraphs,
  };
}

describe('narrative summary gateway', () => {
  it('strictly validates the independent summary route', async () => {
    const handler = createAiGatewayHandler({
      provider: gatewayProvider(
        summaryResponse([
          {
            text: prose,
            citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
          },
        ]),
      ),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/narrative-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(request),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(
      summaryResponse([
        {
          text: prose,
          citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
        },
      ]),
    );
  });

  it('rejects a provider paragraph without its own source', async () => {
    const handler = createAiGatewayHandler({
      provider: gatewayProvider(
        summaryResponse([
          { text: prose.slice(0, 100), citedSourceIds: ['summary-source.act1.duty'] },
          { text: prose.slice(100), citedSourceIds: [] },
        ]),
      ),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/narrative-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(request),
      }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: { code: 'invalid_provider_response' } });
  });
});

describe('narrative summary gateway length guidance', () => {
  it('accepts grounded prose outside the suggested range', async () => {
    const shortText = '亲卫核验信号，据实复命。';
    const handler = createAiGatewayHandler({
      provider: gatewayProvider(
        summaryResponse([
          {
            text: shortText,
            citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
          },
        ]),
      ),
      clock: { nowMs: () => 100 },
      allowedOrigins: ['http://localhost:4174'],
    });
    const response = await handler(
      new Request('http://gateway.local/v1/ai/narrative-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:4174' },
        body: JSON.stringify(request),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(
      summaryResponse([
        {
          text: shortText,
          citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
        },
      ]),
    );
  });
});

describe('DeepSeek narrative summary provider', () => {
  it('requests paragraph-level citations and validates the returned JSON', async () => {
    const fetcher = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      void init;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  paragraphs: [
                    {
                      text: prose,
                      citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });
    const provider = createDeepSeekProvider({
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'secret-key',
      model: 'summary-model',
      fetcher,
    });

    await expect(provider.summarize(request, new AbortController().signal)).resolves.toMatchObject({
      text: prose,
      citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
    });
    const body = String(fetcher.mock.calls[0]![1]!.body);
    expect(body).toContain('每一段都必须有非空citedSourceIds');
    expect(body).toContain('不得补造姓名、性别、出身、功劳或关系');
    expect(body).toContain('建议控制在100至180个字符');
    expect(body).toContain('不得为凑字数填充或补造');
    expect(body).toContain('只返回JSON字段paragraphs');
  });
});
