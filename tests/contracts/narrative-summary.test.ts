import { describe, expect, it } from 'vitest';

import {
  parseNarrativeSummaryRequest,
  parseNarrativeSummaryResponse,
} from '../../packages/contracts/src/index';

const actRequest = parseNarrativeSummaryRequest({
  contractVersion: 1,
  requestId: 'request.summary.act1',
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

const biographyRequest = parseNarrativeSummaryRequest({
  ...actRequest,
  requestId: 'request.summary.campaign',
  kind: 'campaign_biography',
  actId: null,
  targetMinChars: 700,
  targetMaxChars: 1_000,
});

describe('NarrativeSummary v1', () => {
  it('accepts prose only when every required stable source is cited', () => {
    const text =
      '无名亲卫随军在新野试锋，先核阵门，又查信号与退路，复命时不夸大所见。交锋既起，他依令协助传递军情，使赵云得以专心破阵；虽有一处阵门迟滞，事后仍据实说明来由。此役未夺名将之功，却留下了可复核的情报与守责记录，也使军中开始留意这名亲卫的稳当。';
    const response = parseNarrativeSummaryResponse(actRequest, {
      contractVersion: 1,
      requestId: actRequest.requestId,
      paragraphs: [
        {
          text,
          citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
        },
      ],
    });

    expect(response.text.length).toBeGreaterThanOrEqual(100);
    expect(response.citedSourceIds).toEqual([
      'summary-source.act1.duty',
      'summary-source.act1.cost',
    ]);
  });

  it('rejects missing, unknown and invented source citations', () => {
    const text =
      '无名亲卫随军在新野试锋，先核阵门，又查信号与退路，复命时不夸大所见。交锋既起，他依令协助传递军情，使赵云得以专心破阵；虽有一处阵门迟滞，事后仍据实说明来由。此役未夺名将之功，却留下了可复核的情报与守责记录，也使军中开始留意这名亲卫的稳当。';
    expect(() =>
      parseNarrativeSummaryResponse(actRequest, {
        contractVersion: 1,
        requestId: actRequest.requestId,
        paragraphs: [{ text, citedSourceIds: ['summary-source.act1.duty'] }],
      }),
    ).toThrow(/required source/i);
    expect(() =>
      parseNarrativeSummaryResponse(actRequest, {
        contractVersion: 1,
        requestId: actRequest.requestId,
        paragraphs: [
          {
            text,
            citedSourceIds: [
              'summary-source.act1.duty',
              'summary-source.act1.cost',
              'summary-source.act1.invented',
            ],
          },
        ],
      }),
    ).toThrow(/unknown source/i);
  });

  it('requires a non-empty source citation on every paragraph', () => {
    const first =
      '无名亲卫随军核验阵门与信号，复命时据实说明所见，使后续调度有据可查，也没有冒领主将的破阵功劳。';
    const second = '战后他又将阵门迟滞如实列入复盘，留下了可供下一幕回收的职责记录与明确代价。';
    expect(() =>
      parseNarrativeSummaryResponse(actRequest, {
        contractVersion: 1,
        requestId: actRequest.requestId,
        paragraphs: [
          { text: first, citedSourceIds: ['summary-source.act1.duty'] },
          { text: second, citedSourceIds: [] },
        ],
      }),
    ).toThrow(/must contain 1-/i);
  });
});

describe('NarrativeSummary v1 length guidance', () => {
  it('accepts recap and biography prose outside the suggested ranges', () => {
    const shortText = '亲卫据实记下本幕结果。';
    const longRecap =
      '亲卫只据已经确认的事实记录本幕经过，不增饰功劳，也不省略职责结果与实际代价。'.repeat(6);
    const longBiography = longRecap.repeat(6);
    const cases = [
      { request: actRequest, text: shortText },
      { request: actRequest, text: longRecap },
      { request: biographyRequest, text: shortText },
      { request: biographyRequest, text: longBiography },
    ];

    for (const { request, text } of cases) {
      const response = parseNarrativeSummaryResponse(request, {
        contractVersion: 1,
        requestId: request.requestId,
        paragraphs: [
          {
            text,
            citedSourceIds: ['summary-source.act1.duty', 'summary-source.act1.cost'],
          },
        ],
      });

      expect(response.text).toBe(text);
    }
  });
});
