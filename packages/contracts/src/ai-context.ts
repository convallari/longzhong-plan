import type { FactId, MatterId, MemorySemanticId } from './ids';
import { stableId } from './ids';
import type { JsonValue } from './json';
import { parseJsonValue } from './json';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

export const AI_FACT_DISCLOSURES = ['public', 'player_supplied', 'confirmed_result'] as const;

export type AiFactDisclosure = (typeof AI_FACT_DISCLOSURES)[number];

export interface AiVisibleFact {
  readonly key: FactId;
  readonly value: JsonValue;
  readonly disclosure: AiFactDisclosure;
  readonly statement: string;
}

export interface AiSpeakerMemory {
  readonly semanticId: MemorySemanticId;
  readonly summary: string;
  readonly salience: 'low' | 'normal' | 'high';
  readonly sequence: number;
}

export interface AiSpeakerOpenMatter {
  readonly matterId: MatterId;
  readonly summary: string;
}

export interface AiSpeakerContext {
  readonly persona: string;
  readonly speechStyle: string;
  readonly currentDisposition: string | null;
  readonly memories: readonly AiSpeakerMemory[];
  readonly knownFacts: readonly AiVisibleFact[];
  readonly openMatters: readonly AiSpeakerOpenMatter[];
}

function assertUnique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

function parseVisibleFact(value: unknown, index: number, contextRoot: string): AiVisibleFact {
  const context = `${contextRoot}[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['key', 'value', 'disclosure', 'statement'], context);
  return {
    key: stableId.fact(object.key),
    value: parseJsonValue(object.value, `${context}.value`),
    disclosure: readEnum(object.disclosure, AI_FACT_DISCLOSURES, `${context}.disclosure`),
    statement: readString(object.statement, `${context}.statement`, {
      minLength: 1,
      maxLength: 240,
    }),
  };
}

export function parseAiVisibleFacts(value: unknown, context: string): readonly AiVisibleFact[] {
  const facts = readArray(value, context, { maxLength: 32 }).map((item, index) =>
    parseVisibleFact(item, index, context),
  );
  assertUnique(
    facts.map((fact) => fact.key),
    context,
  );
  return facts;
}

function parseSpeakerMemory(value: unknown, index: number): AiSpeakerMemory {
  const context = `AiSpeakerContext.memories[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['semanticId', 'summary', 'salience', 'sequence'], context);
  return {
    semanticId: stableId.memorySemantic(object.semanticId),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 320 }),
    salience: readEnum(object.salience, ['low', 'normal', 'high'] as const, `${context}.salience`),
    sequence: readInteger(object.sequence, `${context}.sequence`, { min: 0 }),
  };
}

function parseSpeakerOpenMatter(value: unknown, index: number): AiSpeakerOpenMatter {
  const context = `AiSpeakerContext.openMatters[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['matterId', 'summary'], context);
  return {
    matterId: stableId.matter(object.matterId),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
  };
}

export function parseAiSpeakerContext(value: unknown): AiSpeakerContext {
  const context = 'AiSpeakerContext';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['persona', 'speechStyle', 'currentDisposition', 'memories', 'knownFacts', 'openMatters'],
    context,
  );
  const memories = readArray(object.memories, `${context}.memories`, { maxLength: 12 }).map(
    parseSpeakerMemory,
  );
  const knownFacts = parseAiVisibleFacts(object.knownFacts, `${context}.knownFacts`);
  const openMatters = readArray(object.openMatters, `${context}.openMatters`, {
    maxLength: 8,
  }).map(parseSpeakerOpenMatter);
  assertUnique(
    memories.map((memory) => `${memory.semanticId}:${memory.sequence}`),
    `${context}.memories`,
  );
  assertUnique(
    openMatters.map((matter) => matter.matterId),
    `${context}.openMatters`,
  );
  return {
    persona: readString(object.persona, `${context}.persona`, { minLength: 1, maxLength: 600 }),
    speechStyle: readString(object.speechStyle, `${context}.speechStyle`, {
      minLength: 1,
      maxLength: 360,
    }),
    currentDisposition:
      object.currentDisposition === null
        ? null
        : readString(object.currentDisposition, `${context}.currentDisposition`, {
            minLength: 1,
            maxLength: 240,
          }),
    memories,
    knownFacts,
    openMatters,
  };
}
