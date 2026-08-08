import type {
  CharacterEvaluation,
  CharacterMemoryEffect,
  CharacterMemoryEvent,
  CharacterState,
  GameState,
  Knower,
  KnowledgeRecord,
  OpenMatter,
  PlayerState,
} from './game';
import { validateGameStateReferences } from './game-state-validation';
import {
  GAME_STATE_SCHEMA_VERSION,
  KNOWLEDGE_SOURCES,
  MEMORY_RELATION_KINDS,
  MEMORY_SALIENCE_LEVELS,
  OPEN_MATTER_KINDS,
} from './game';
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

function assertUnique(values: readonly string[], context: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

function parseConfirmedFacts(value: unknown): Readonly<Record<string, JsonValue>> {
  const object = readObject(value, 'GameState.confirmedFacts');
  if (Object.keys(object).length > 500) {
    throw new RangeError('GameState.confirmedFacts may contain at most 500 entries');
  }

  return Object.fromEntries(
    Object.entries(object).map(([key, fact]) => {
      stableId.fact(key);
      return [key, parseJsonValue(fact, `GameState.confirmedFacts.${key}`)];
    }),
  );
}

function parseStringIds<T extends string>(
  value: unknown,
  context: string,
  parser: (item: unknown) => T,
  maxLength = 2_000,
): readonly T[] {
  const ids = readArray(value, context, { maxLength }).map(parser);
  assertUnique(ids, context);
  return ids;
}

function parsePlayerState(value: unknown): PlayerState {
  const object = readObject(value, 'GameState.playerState');
  assertExactKeys(object, ['roleId', 'dutyIds'], 'GameState.playerState');

  return {
    roleId: object.roleId === null ? null : stableId.role(object.roleId),
    dutyIds: parseStringIds(object.dutyIds, 'GameState.playerState.dutyIds', stableId.duty, 100),
  } as PlayerState;
}

function parseKnower(value: unknown, context: string): Knower {
  const object = readObject(value, context);
  const kind = readEnum(object.kind, ['player', 'character'] as const, `${context}.kind`);

  if (kind === 'player') {
    assertExactKeys(object, ['kind'], context);
    return { kind };
  }

  assertExactKeys(object, ['kind', 'characterId'], context);
  return { kind, characterId: stableId.character(object.characterId) };
}

function parseKnowledge(value: unknown): readonly KnowledgeRecord[] {
  const records = readArray(value, 'GameState.knowledge', { maxLength: 2_000 }).map(
    (item, index) => {
      const context = `GameState.knowledge[${index}]`;
      const object = readObject(item, context);
      assertExactKeys(
        object,
        ['knower', 'factId', 'source', 'sourceEventId', 'acquiredSequence'],
        context,
      );
      return {
        knower: parseKnower(object.knower, `${context}.knower`),
        factId: stableId.fact(object.factId),
        source: readEnum(object.source, KNOWLEDGE_SOURCES, `${context}.source`),
        sourceEventId: stableId.domainEvent(object.sourceEventId),
        acquiredSequence: readInteger(object.acquiredSequence, `${context}.acquiredSequence`, {
          min: 0,
        }),
      };
    },
  );

  const keys = records.map((record) =>
    record.knower.kind === 'player'
      ? `player:${record.factId}`
      : `character:${record.knower.characterId}:${record.factId}`,
  );
  assertUnique(keys, 'GameState.knowledge');
  return records;
}

function parseEvaluation(value: unknown, context: string): CharacterEvaluation {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['evaluationId', 'levelId', 'evidenceMemoryIds', 'updatedSequence'],
    context,
  );

  return {
    evaluationId: stableId.evaluation(object.evaluationId),
    levelId: stableId.evaluationLevel(object.levelId),
    evidenceMemoryIds: parseStringIds(
      object.evidenceMemoryIds,
      `${context}.evidenceMemoryIds`,
      stableId.memory,
      100,
    ),
    updatedSequence: readInteger(object.updatedSequence, `${context}.updatedSequence`, { min: 0 }),
  } as CharacterEvaluation;
}

function parseCharacterStates(value: unknown): readonly CharacterState[] {
  const states = readArray(value, 'GameState.characterStates', { maxLength: 100 }).map(
    (item, index) => {
      const context = `GameState.characterStates[${index}]`;
      const object = readObject(item, context);
      assertExactKeys(object, ['characterId', 'evaluations'], context);
      const evaluations = readArray(object.evaluations, `${context}.evaluations`, {
        maxLength: 100,
      }).map((evaluation, evaluationIndex) =>
        parseEvaluation(evaluation, `${context}.evaluations[${evaluationIndex}]`),
      );
      assertUnique(
        evaluations.map((evaluation) => evaluation.evaluationId),
        `${context}.evaluations`,
      );
      return { characterId: stableId.character(object.characterId), evaluations };
    },
  );
  assertUnique(
    states.map((state) => state.characterId),
    'GameState.characterStates',
  );
  return states;
}

function parseMemoryEffect(value: unknown, context: string): CharacterMemoryEffect {
  const object = readObject(value, context);
  const kind = readEnum(
    object.kind,
    ['knowledge_acquired', 'evaluation_set', 'matter_opened', 'matter_resolved'] as const,
    `${context}.kind`,
  );

  if (kind === 'knowledge_acquired') {
    assertExactKeys(object, ['kind', 'factId'], context);
    return { kind, factId: stableId.fact(object.factId) };
  }
  if (kind === 'evaluation_set') {
    assertExactKeys(object, ['kind', 'evaluationId', 'levelId'], context);
    return {
      kind,
      evaluationId: stableId.evaluation(object.evaluationId),
      levelId: stableId.evaluationLevel(object.levelId),
    };
  }

  assertExactKeys(object, ['kind', 'matterId'], context);
  return { kind, matterId: stableId.matter(object.matterId) };
}

function parseMemory(value: unknown, index: number): CharacterMemoryEvent {
  const context = `GameState.memories[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'memoryId',
      'characterId',
      'sourceEventId',
      'contentVersion',
      'chapterId',
      'actId',
      'sceneId',
      'semanticId',
      'topicIds',
      'salience',
      'sequence',
      'relation',
      'effects',
    ],
    context,
  );

  let relation: CharacterMemoryEvent['relation'] = null;
  if (object.relation !== null) {
    const relationObject = readObject(object.relation, `${context}.relation`);
    assertExactKeys(relationObject, ['kind', 'targetMemoryId'], `${context}.relation`);
    relation = {
      kind: readEnum(relationObject.kind, MEMORY_RELATION_KINDS, `${context}.relation.kind`),
      targetMemoryId: stableId.memory(relationObject.targetMemoryId),
    };
  }

  return {
    memoryId: stableId.memory(object.memoryId),
    characterId: stableId.character(object.characterId),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    contentVersion: readString(object.contentVersion, `${context}.contentVersion`, {
      maxLength: 80,
    }),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    semanticId: stableId.memorySemantic(object.semanticId),
    topicIds: parseStringIds(object.topicIds, `${context}.topicIds`, stableId.topic, 50),
    salience: readEnum(object.salience, MEMORY_SALIENCE_LEVELS, `${context}.salience`),
    sequence: readInteger(object.sequence, `${context}.sequence`, { min: 0 }),
    relation,
    effects: readArray(object.effects, `${context}.effects`, { maxLength: 20 }).map(
      (effect, effectIndex) => parseMemoryEffect(effect, `${context}.effects[${effectIndex}]`),
    ),
  };
}

function parseOpenMatters(value: unknown): readonly OpenMatter[] {
  const matters = readArray(value, 'GameState.openMatters', { maxLength: 500 }).map(
    (item, index) => {
      const context = `GameState.openMatters[${index}]`;
      const object = readObject(item, context);
      assertExactKeys(
        object,
        ['matterId', 'characterId', 'kind', 'topicId', 'openedByMemoryId', 'dueSceneId'],
        context,
      );
      return {
        matterId: stableId.matter(object.matterId),
        characterId: stableId.character(object.characterId),
        kind: readEnum(object.kind, OPEN_MATTER_KINDS, `${context}.kind`),
        topicId: stableId.topic(object.topicId),
        openedByMemoryId: stableId.memory(object.openedByMemoryId),
        dueSceneId: object.dueSceneId === null ? null : stableId.scene(object.dueSceneId),
      };
    },
  );
  assertUnique(
    matters.map((matter) => matter.matterId),
    'GameState.openMatters',
  );
  return matters;
}

export function parseGameState(value: unknown): GameState {
  const object = readObject(value, 'GameState');
  assertExactKeys(
    object,
    [
      'schemaVersion',
      'contentVersion',
      'chapterId',
      'actId',
      'sceneId',
      'confirmedFacts',
      'consumedActionIds',
      'processedCommandIds',
      'playerState',
      'knowledge',
      'characterStates',
      'memories',
      'openMatters',
      'sequence',
    ],
    'GameState',
  );
  const version = readInteger(object.schemaVersion, 'GameState.schemaVersion');
  if (version !== GAME_STATE_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported GameState schema version: ${version}`);
  }

  const state: GameState = {
    schemaVersion: GAME_STATE_SCHEMA_VERSION,
    contentVersion: readString(object.contentVersion, 'GameState.contentVersion', {
      maxLength: 80,
    }),
    chapterId: stableId.chapter(object.chapterId),
    actId: stableId.act(object.actId),
    sceneId: stableId.scene(object.sceneId),
    confirmedFacts: parseConfirmedFacts(object.confirmedFacts),
    consumedActionIds: parseStringIds(
      object.consumedActionIds,
      'GameState.consumedActionIds',
      stableId.action,
    ),
    processedCommandIds: parseStringIds(
      object.processedCommandIds,
      'GameState.processedCommandIds',
      stableId.command,
    ),
    playerState: parsePlayerState(object.playerState),
    knowledge: parseKnowledge(object.knowledge),
    characterStates: parseCharacterStates(object.characterStates),
    memories: readArray(object.memories, 'GameState.memories', { maxLength: 5_000 }).map(
      parseMemory,
    ),
    openMatters: parseOpenMatters(object.openMatters),
    sequence: readInteger(object.sequence, 'GameState.sequence', { min: 0 }),
  };

  assertUnique(
    state.memories.map((memory) => memory.memoryId),
    'GameState.memories',
  );
  validateGameStateReferences(state);
  return state;
}
