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

const DEFAULT_ACTOR_CONTEXT = 'AiWorldEvolutionRequest.actor';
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
  actorContext: string,
) {
  return readArray(object[field], `${actorContext}.${field}`, { maxLength: 100 }).map(
    (item, index) => {
      const itemContext = `${actorContext}.${field}[${index}]`;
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

function parseActorKnowledge(object: Record<string, unknown>, actorContext: string) {
  return readArray(object.knowledge, `${actorContext}.knowledge`, { maxLength: 100 }).map(
    (item, index) => {
      const context = `${actorContext}.knowledge[${index}]`;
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

function parseActorContinuity(object: Record<string, unknown>, actorContext: string) {
  const intentions = parseActorStateEntries(object, 'intentions', actorContext);
  const commitments = parseActorStateEntries(object, 'commitments', actorContext);
  const matters = parseActorStateEntries(object, 'unresolvedMatters', actorContext);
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

export function parseAiWorldActor(
  value: unknown,
  actorContext = DEFAULT_ACTOR_CONTEXT,
): AiWorldActorContext {
  const object = readObject(value, actorContext);
  assertExactKeys(object, ACTOR_KEYS, actorContext);
  return {
    characterId: stableId.character(object.characterId),
    displayName: readString(object.displayName, `${actorContext}.displayName`, {
      minLength: 1,
      maxLength: 80,
    }),
    locationId: id(object.locationId, `${actorContext}.locationId`),
    publicRole: readString(object.publicRole, `${actorContext}.publicRole`, {
      minLength: 1,
      maxLength: 160,
    }),
    baseRelationToPlayer: readString(
      object.baseRelationToPlayer,
      `${actorContext}.baseRelationToPlayer`,
      { minLength: 1, maxLength: 160 },
    ),
    authority: readString(object.authority, `${actorContext}.authority`, {
      minLength: 1,
      maxLength: 240,
    }),
    persona: readString(object.persona, `${actorContext}.persona`, {
      minLength: 1,
      maxLength: 1_000,
    }),
    values: strings(object.values, `${actorContext}.values`, 12, 240),
    taboos: strings(object.taboos, `${actorContext}.taboos`, 12, 240),
    speechStyle: strings(object.speechStyle, `${actorContext}.speechStyle`, 12, 240),
    addressGuidance: readString(object.addressGuidance, `${actorContext}.addressGuidance`, {
      minLength: 1,
      maxLength: 500,
    }),
    reactionTraits: strings(object.reactionTraits, `${actorContext}.reactionTraits`, 12, 320),
    relationshipAttitude: readEnum(
      object.relationshipAttitude,
      WORLD_RELATIONSHIP_ATTITUDES,
      `${actorContext}.relationshipAttitude`,
    ),
    trustToPlayer: readInteger(object.trustToPlayer, `${actorContext}.trustToPlayer`, {
      min: 0,
      max: 100,
    }),
    beliefs: readArray(object.beliefs, `${actorContext}.beliefs`, { maxLength: 30 }).map(
      (item, index) => parseBelief(item, `${actorContext}.beliefs[${index}]`),
    ),
    knowledge: parseActorKnowledge(object, actorContext),
    ...parseActorContinuity(object, actorContext),
    emotionalState: readString(object.emotionalState, `${actorContext}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    relevantMemories: strings(object.relevantMemories, `${actorContext}.relevantMemories`, 20, 500),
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
