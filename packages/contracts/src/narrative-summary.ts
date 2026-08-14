import type { ActId, RequestId } from './ids';
import { stableId, parseStableId } from './ids';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const NARRATIVE_SUMMARY_CONTRACT_VERSION = 1 as const;
export const NARRATIVE_SUMMARY_KINDS = ['act_recap', 'campaign_biography'] as const;
export const NARRATIVE_SUMMARY_STYLES = ['third_person_concise_biography'] as const;
export const NARRATIVE_FACT_CATEGORIES = [
  'hard_node',
  'milestone',
  'player_contribution',
  'duty_result',
  'remediation',
  'public_evaluation',
  'metric_change',
  'cost',
] as const;

export type NarrativeSummaryKind = (typeof NARRATIVE_SUMMARY_KINDS)[number];
export type NarrativeSummaryStyle = (typeof NARRATIVE_SUMMARY_STYLES)[number];
export type NarrativeFactCategory = (typeof NARRATIVE_FACT_CATEGORIES)[number];

export interface NarrativeSummaryFact {
  readonly sourceId: string;
  readonly category: NarrativeFactCategory;
  readonly text: string;
  readonly required: boolean;
}

export interface NarrativeSummaryRequest {
  readonly contractVersion: typeof NARRATIVE_SUMMARY_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly kind: NarrativeSummaryKind;
  readonly actId: ActId | null;
  readonly facts: readonly NarrativeSummaryFact[];
  readonly targetMinChars: number;
  readonly targetMaxChars: number;
  readonly style: NarrativeSummaryStyle;
}

export interface NarrativeSummaryResponse {
  readonly contractVersion: typeof NARRATIVE_SUMMARY_CONTRACT_VERSION;
  readonly requestId: RequestId;
  readonly paragraphs: readonly NarrativeSummaryParagraph[];
  /** Derived locally from paragraphs; it is not an AI-authored wire field. */
  readonly text: string;
  /** Derived locally as the stable-order union of paragraph citations. */
  readonly citedSourceIds: readonly string[];
}

export interface NarrativeSummaryParagraph {
  readonly text: string;
  readonly citedSourceIds: readonly string[];
}

function unique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) throw new TypeError(`${context} must be unique`);
}

function parseSourceId(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

export function parseNarrativeSummaryRequest(value: unknown): NarrativeSummaryRequest {
  const context = 'NarrativeSummaryRequest';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'contractVersion',
      'requestId',
      'kind',
      'actId',
      'facts',
      'targetMinChars',
      'targetMaxChars',
      'style',
    ],
    context,
  );
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== NARRATIVE_SUMMARY_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported NarrativeSummaryRequest version: ${version}`);
  }
  const kind = readEnum(object.kind, NARRATIVE_SUMMARY_KINDS, `${context}.kind`);
  const actId = object.actId === null ? null : stableId.act(object.actId);
  if ((kind === 'act_recap') !== (actId !== null)) {
    throw new TypeError(`${context}.actId must be present only for an act recap`);
  }
  const targetMinChars = readInteger(object.targetMinChars, `${context}.targetMinChars`, {
    min: 1,
  });
  const targetMaxChars = readInteger(object.targetMaxChars, `${context}.targetMaxChars`, {
    min: targetMinChars,
  });
  if (kind === 'act_recap' && (targetMinChars !== 100 || targetMaxChars !== 180)) {
    throw new RangeError(`${context} act recap target must be 100-180 characters`);
  }
  if (kind === 'campaign_biography' && (targetMinChars !== 700 || targetMaxChars !== 1_000)) {
    throw new RangeError(`${context} biography target must be 700-1000 characters`);
  }
  const facts = readArray(object.facts, `${context}.facts`, { minLength: 1, maxLength: 200 }).map(
    (item, index): NarrativeSummaryFact => {
      const factContext = `${context}.facts[${index}]`;
      const fact = readObject(item, factContext);
      assertExactKeys(fact, ['sourceId', 'category', 'text', 'required'], factContext);
      return {
        sourceId: parseSourceId(fact.sourceId, `${factContext}.sourceId`),
        category: readEnum(fact.category, NARRATIVE_FACT_CATEGORIES, `${factContext}.category`),
        text: readString(fact.text, `${factContext}.text`, { minLength: 1, maxLength: 360 }),
        required: readBoolean(fact.required, `${factContext}.required`),
      };
    },
  );
  unique(
    facts.map((fact) => fact.sourceId),
    `${context}.facts sourceId`,
  );
  return {
    contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    kind,
    actId,
    facts,
    targetMinChars,
    targetMaxChars,
    style: readEnum(object.style, NARRATIVE_SUMMARY_STYLES, `${context}.style`),
  };
}

export function parseNarrativeSummaryResponse(
  request: NarrativeSummaryRequest,
  value: unknown,
): NarrativeSummaryResponse {
  const context = 'NarrativeSummaryResponse';
  const object = readObject(value, context);
  assertExactKeys(object, ['contractVersion', 'requestId', 'paragraphs'], context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== NARRATIVE_SUMMARY_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported NarrativeSummaryResponse version: ${version}`);
  }
  const requestId = stableId.request(object.requestId);
  if (requestId !== request.requestId) throw new TypeError(`${context}.requestId does not match`);
  const offered = new Set(request.facts.map((fact) => fact.sourceId));
  const paragraphs = readArray(object.paragraphs, `${context}.paragraphs`, {
    minLength: 1,
    maxLength: request.kind === 'act_recap' ? 3 : 12,
  }).map((item, index): NarrativeSummaryParagraph => {
    const paragraphContext = `${context}.paragraphs[${index}]`;
    const paragraph = readObject(item, paragraphContext);
    assertExactKeys(paragraph, ['text', 'citedSourceIds'], paragraphContext);
    const citedSourceIds = readArray(
      paragraph.citedSourceIds,
      `${paragraphContext}.citedSourceIds`,
      { minLength: 1, maxLength: 200 },
    ).map((sourceId, sourceIndex) =>
      parseSourceId(sourceId, `${paragraphContext}.citedSourceIds[${sourceIndex}]`),
    );
    unique(citedSourceIds, `${paragraphContext}.citedSourceIds`);
    if (citedSourceIds.some((sourceId) => !offered.has(sourceId))) {
      throw new TypeError(`${paragraphContext} cites an unknown source`);
    }
    return {
      text: readString(paragraph.text, `${paragraphContext}.text`, {
        minLength: 1,
        maxLength: request.targetMaxChars,
      }),
      citedSourceIds,
    };
  });
  const text = paragraphs.map((paragraph) => paragraph.text).join('\n\n');
  if (text.length < request.targetMinChars || text.length > request.targetMaxChars) {
    throw new RangeError(
      `${context}.paragraphs combined text must be ${request.targetMinChars}-${request.targetMaxChars} characters`,
    );
  }
  const citedSourceIds = [...new Set(paragraphs.flatMap((paragraph) => paragraph.citedSourceIds))];
  const cited = new Set(citedSourceIds);
  if (request.facts.some((fact) => fact.required && !cited.has(fact.sourceId))) {
    throw new TypeError(`${context} omits a required source`);
  }
  const response = {
    contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
    requestId,
    paragraphs,
  } as unknown as NarrativeSummaryResponse;
  Object.defineProperties(response, {
    text: { value: text, enumerable: false },
    citedSourceIds: { value: citedSourceIds, enumerable: false },
  });
  return response;
}
