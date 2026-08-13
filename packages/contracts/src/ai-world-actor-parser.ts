import { parseStableId, stableId } from './ids';
import { parseJsonValue } from './json';
import type { AiWorldActorBelief, AiWorldActorContext, AiWorldPresentCharacter } from './ai-world';
import {
  WORLD_COMMITMENT_STATUSES,
  WORLD_INTENTION_STATUSES,
  WORLD_INTENTION_URGENCIES,
  WORLD_KNOWLEDGE_SOURCE_KINDS,
  WORLD_MATTER_STATUSES,
  WORLD_RELATIONSHIP_ATTITUDES,
} from './world';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

const ACTOR_CONTEXT = 'AiWorldEvolutionRequest.actor';
const ACTOR_KEYS = [
  'characterId',
  'displayName',
  'locationId',
  'publicRole',
  'baseRelationToPlayer',
  'authority',
  'persona',
  'values',
  'taboos',
  'speechStyle',
  'addressGuidance',
  'reactionTraits',
  'relationshipAttitude',
  'trustToPlayer',
  'beliefs',
  'knowledge',
  'intentions',
  'commitments',
  'unresolvedMatters',
  'emotionalState',
  'relevantMemories',
] as const;

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function strings(value: unknown, context: string, maxLength: number, itemMax: number) {
  return readArray(value, context, { maxLength }).map((item, index) =>
    readString(item, `${context}[${index}]`, { minLength: 1, maxLength: itemMax }),
  );
}

function parseBelief(value: unknown, context: string): AiWorldActorBelief {
  const object = readObject(value, context);
  assertExactKeys(object, ['beliefId', 'proposition', 'confidence'], context);
  return {
    beliefId: id(object.beliefId, `${context}.beliefId`),
    proposition: readString(object.proposition, `${context}.proposition`, {
      minLength: 1,
      maxLength: 400,
    }),
    confidence: readInteger(object.confidence, `${context}.confidence`, { min: 0, max: 100 }),
  };
}

function parseActorStateEntries(
  object: Record<string, unknown>,
  field: 'intentions' | 'commitments' | 'unresolvedMatters',
) {
  return readArray(object[field], `${ACTOR_CONTEXT}.${field}`, { maxLength: 100 }).map(
    (item, index) => {
      const itemContext = `${ACTOR_CONTEXT}.${field}[${index}]`;
      const entry = readObject(item, itemContext);
      const idKey =
        field === 'intentions'
          ? 'intentionId'
          : field === 'commitments'
            ? 'commitmentId'
            : 'matterId';
      const keys =
        field === 'intentions'
          ? [idKey, 'summary', 'urgency', 'status']
          : [idKey, 'summary', 'status'];
      assertExactKeys(entry, keys, itemContext);
      return { entry, idKey, itemContext };
    },
  );
}

function parseActorKnowledge(object: Record<string, unknown>) {
  return readArray(object.knowledge, `${ACTOR_CONTEXT}.knowledge`, { maxLength: 100 }).map(
    (item, index) => {
      const context = `${ACTOR_CONTEXT}.knowledge[${index}]`;
      const entry = readObject(item, context);
      assertExactKeys(entry, ['knowledgeId', 'factId', 'factValue', 'sourceKind'], context);
      return {
        knowledgeId: id(entry.knowledgeId, `${context}.knowledgeId`),
        factId: id(entry.factId, `${context}.factId`),
        factValue: parseJsonValue(entry.factValue),
        sourceKind: readEnum(
          entry.sourceKind,
          WORLD_KNOWLEDGE_SOURCE_KINDS,
          `${context}.sourceKind`,
        ),
      };
    },
  );
}

function parseActorContinuity(object: Record<string, unknown>) {
  const intentions = parseActorStateEntries(object, 'intentions');
  const commitments = parseActorStateEntries(object, 'commitments');
  const matters = parseActorStateEntries(object, 'unresolvedMatters');
  return {
    intentions: intentions.map(({ entry, idKey, itemContext }) => ({
      intentionId: id(entry[idKey], `${itemContext}.${idKey}`),
      summary: readString(entry.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
      urgency: readEnum(entry.urgency, WORLD_INTENTION_URGENCIES, `${itemContext}.urgency`),
      status: readEnum(entry.status, WORLD_INTENTION_STATUSES, `${itemContext}.status`),
    })),
    commitments: commitments.map(({ entry, idKey, itemContext }) => ({
      commitmentId: id(entry[idKey], `${itemContext}.${idKey}`),
      summary: readString(entry.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
      status: readEnum(entry.status, WORLD_COMMITMENT_STATUSES, `${itemContext}.status`),
    })),
    unresolvedMatters: matters.map(({ entry, idKey, itemContext }) => ({
      matterId: id(entry[idKey], `${itemContext}.${idKey}`),
      summary: readString(entry.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
      status: readEnum(entry.status, WORLD_MATTER_STATUSES, `${itemContext}.status`),
    })),
  };
}

export function parseAiWorldActor(value: unknown): AiWorldActorContext {
  const object = readObject(value, ACTOR_CONTEXT);
  assertExactKeys(object, ACTOR_KEYS, ACTOR_CONTEXT);
  return {
    characterId: stableId.character(object.characterId),
    displayName: readString(object.displayName, `${ACTOR_CONTEXT}.displayName`, {
      minLength: 1,
      maxLength: 80,
    }),
    locationId: id(object.locationId, `${ACTOR_CONTEXT}.locationId`),
    publicRole: readString(object.publicRole, `${ACTOR_CONTEXT}.publicRole`, {
      minLength: 1,
      maxLength: 160,
    }),
    baseRelationToPlayer: readString(
      object.baseRelationToPlayer,
      `${ACTOR_CONTEXT}.baseRelationToPlayer`,
      { minLength: 1, maxLength: 160 },
    ),
    authority: readString(object.authority, `${ACTOR_CONTEXT}.authority`, {
      minLength: 1,
      maxLength: 240,
    }),
    persona: readString(object.persona, `${ACTOR_CONTEXT}.persona`, {
      minLength: 1,
      maxLength: 1_000,
    }),
    values: strings(object.values, `${ACTOR_CONTEXT}.values`, 12, 240),
    taboos: strings(object.taboos, `${ACTOR_CONTEXT}.taboos`, 12, 240),
    speechStyle: strings(object.speechStyle, `${ACTOR_CONTEXT}.speechStyle`, 12, 240),
    addressGuidance: readString(object.addressGuidance, `${ACTOR_CONTEXT}.addressGuidance`, {
      minLength: 1,
      maxLength: 500,
    }),
    reactionTraits: strings(object.reactionTraits, `${ACTOR_CONTEXT}.reactionTraits`, 12, 320),
    relationshipAttitude: readEnum(
      object.relationshipAttitude,
      WORLD_RELATIONSHIP_ATTITUDES,
      `${ACTOR_CONTEXT}.relationshipAttitude`,
    ),
    trustToPlayer: readInteger(object.trustToPlayer, `${ACTOR_CONTEXT}.trustToPlayer`, {
      min: 0,
      max: 100,
    }),
    beliefs: readArray(object.beliefs, `${ACTOR_CONTEXT}.beliefs`, { maxLength: 30 }).map(
      (item, index) => parseBelief(item, `${ACTOR_CONTEXT}.beliefs[${index}]`),
    ),
    knowledge: parseActorKnowledge(object),
    ...parseActorContinuity(object),
    emotionalState: readString(object.emotionalState, `${ACTOR_CONTEXT}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    relevantMemories: strings(
      object.relevantMemories,
      `${ACTOR_CONTEXT}.relevantMemories`,
      20,
      500,
    ),
  };
}

export function parseAiWorldPresentCharacters(
  value: unknown,
  options: { readonly context?: string; readonly minLength?: number } = {},
): readonly AiWorldPresentCharacter[] {
  const context = options.context ?? 'AiWorldEvolutionRequest.presentCharacters';
  const result = readArray(value, context, {
    minLength: options.minLength ?? 1,
    maxLength: 30,
  }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const object = readObject(item, itemContext);
    assertExactKeys(object, ['characterId', 'displayName', 'publicRole'], itemContext);
    return {
      characterId: stableId.character(object.characterId),
      displayName: readString(object.displayName, `${itemContext}.displayName`, {
        minLength: 1,
        maxLength: 80,
      }),
      publicRole: readString(object.publicRole, `${itemContext}.publicRole`, {
        minLength: 1,
        maxLength: 160,
      }),
    };
  });
  if (new Set(result.map((item) => item.characterId)).size !== result.length) {
    throw new TypeError(`${context} contains duplicate characters`);
  }
  return result;
}
