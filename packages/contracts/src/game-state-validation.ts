import type { CharacterMemoryEffect, CharacterMemoryEvent, GameState } from './game';

interface MatterLifecycle {
  readonly characterId: string;
  readonly openedByMemoryId: string;
  open: boolean;
}

interface EvaluationSetting {
  readonly memory: CharacterMemoryEvent;
  readonly levelId: string;
}

function evaluationKey(characterId: string, evaluationId: string): string {
  return `${characterId}:${evaluationId}`;
}

function knowledgeKey(
  characterId: string,
  factId: string,
  sourceEventId: string,
  acquiredSequence: number,
): string {
  return JSON.stringify([characterId, factId, sourceEventId, acquiredSequence]);
}

function collectCharacterKnowledgeKeys(state: GameState): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const record of state.knowledge) {
    if (record.knower.kind === 'character') {
      keys.add(
        knowledgeKey(
          record.knower.characterId,
          record.factId,
          record.sourceEventId,
          record.acquiredSequence,
        ),
      );
    }
  }
  return keys;
}

function validateMemoryEffect(
  memory: CharacterMemoryEvent,
  effect: CharacterMemoryEffect,
  factIds: ReadonlySet<string>,
  characterKnowledgeKeys: ReadonlySet<string>,
  matterLifecycle: Map<string, MatterLifecycle>,
): void {
  if (effect.kind === 'knowledge_acquired') {
    if (!factIds.has(effect.factId)) {
      throw new TypeError('Memory knowledge effects must reference a confirmed fact');
    }
    const matchingKnowledge = characterKnowledgeKeys.has(
      knowledgeKey(memory.characterId, effect.factId, memory.sourceEventId, memory.sequence),
    );
    if (!matchingKnowledge) {
      throw new TypeError('Memory knowledge effects must match the character knowledge ledger');
    }
  }
  if (effect.kind === 'matter_opened') {
    if (matterLifecycle.has(effect.matterId)) {
      throw new TypeError('A matter may only be opened once');
    }
    matterLifecycle.set(effect.matterId, {
      characterId: memory.characterId,
      openedByMemoryId: memory.memoryId,
      open: true,
    });
  }
  if (effect.kind === 'matter_resolved') {
    const lifecycle = matterLifecycle.get(effect.matterId);
    if (
      lifecycle === undefined ||
      !lifecycle.open ||
      lifecycle.characterId !== memory.characterId
    ) {
      throw new TypeError('A matter must be opened before the same character resolves it');
    }
    lifecycle.open = false;
  }
}

function validateMemories(
  state: GameState,
  characterIds: ReadonlySet<string>,
  memories: ReadonlyMap<string, CharacterMemoryEvent>,
  factIds: ReadonlySet<string>,
  characterKnowledgeKeys: ReadonlySet<string>,
): Map<string, MatterLifecycle> {
  let previousSequence = -1;
  const memoryIndexes = new Map(state.memories.map((memory, index) => [memory.memoryId, index]));
  const matterLifecycle = new Map<string, MatterLifecycle>();

  state.memories.forEach((memory, index) => {
    if (!characterIds.has(memory.characterId)) {
      throw new TypeError(`GameState.memories[${index}] references an unknown character`);
    }
    if (memory.sequence <= previousSequence || memory.sequence > state.sequence) {
      throw new RangeError('GameState.memories must have strictly increasing valid sequences');
    }
    previousSequence = memory.sequence;
    if (memory.relation !== null) {
      const target = memories.get(memory.relation.targetMemoryId);
      const targetIndex = memoryIndexes.get(memory.relation.targetMemoryId);
      if (
        target === undefined ||
        targetIndex === undefined ||
        targetIndex >= index ||
        target.characterId !== memory.characterId
      ) {
        throw new TypeError(
          'Memory relations must reference an earlier memory of the same character',
        );
      }
    }
    for (const effect of memory.effects) {
      validateMemoryEffect(memory, effect, factIds, characterKnowledgeKeys, matterLifecycle);
    }
  });
  return matterLifecycle;
}

function validateKnowledge(
  state: GameState,
  factIds: ReadonlySet<string>,
  characterIds: ReadonlySet<string>,
): void {
  for (const record of state.knowledge) {
    if (!factIds.has(record.factId)) {
      throw new TypeError('Knowledge must reference a confirmed fact');
    }
    if (record.knower.kind === 'character' && !characterIds.has(record.knower.characterId)) {
      throw new TypeError('Knowledge must reference a known character state');
    }
    if (record.acquiredSequence > state.sequence) {
      throw new RangeError('Knowledge cannot be acquired after the current state sequence');
    }
  }
}

function collectEvaluationSettings(state: GameState): ReadonlyMap<string, EvaluationSetting> {
  const latestSettings = new Map<string, EvaluationSetting>();
  for (const memory of state.memories) {
    const setInMemory = new Set<string>();
    for (const effect of memory.effects) {
      if (effect.kind !== 'evaluation_set') {
        continue;
      }
      const key = evaluationKey(memory.characterId, effect.evaluationId);
      if (setInMemory.has(key)) {
        throw new TypeError('A memory may set each character evaluation only once');
      }
      setInMemory.add(key);
      latestSettings.set(key, { memory, levelId: effect.levelId });
    }
  }
  return latestSettings;
}

function validateEvaluationEvidence(
  state: GameState,
  characterId: string,
  evaluationId: string,
  evidenceMemoryIds: readonly string[],
  memories: ReadonlyMap<string, CharacterMemoryEvent>,
): readonly CharacterMemoryEvent[] {
  if (evidenceMemoryIds.length === 0) {
    throw new TypeError('Character evaluations require at least one memory as evidence');
  }
  const evidence = evidenceMemoryIds.map((id) => memories.get(id));
  if (evidence.some((memory) => memory?.characterId !== characterId)) {
    throw new TypeError('Evaluation evidence must belong to the evaluated character');
  }
  const resolved = evidence as readonly CharacterMemoryEvent[];
  for (let index = 1; index < resolved.length; index += 1) {
    if (resolved[index - 1]!.sequence >= resolved[index]!.sequence) {
      throw new TypeError('Evaluation evidence must use strictly increasing memory sequences');
    }
  }
  if (!state.characterStates.some((character) => character.characterId === characterId)) {
    throw new TypeError(`Evaluation ${evaluationId} references an unknown character`);
  }
  return resolved;
}

function validateEvaluationProjections(
  state: GameState,
  memories: ReadonlyMap<string, CharacterMemoryEvent>,
): void {
  const latestSettings = collectEvaluationSettings(state);
  const projectedKeys = new Set<string>();

  for (const character of state.characterStates) {
    for (const evaluation of character.evaluations) {
      const key = evaluationKey(character.characterId, evaluation.evaluationId);
      const latestSetting = latestSettings.get(key);
      const evidence = validateEvaluationEvidence(
        state,
        character.characterId,
        evaluation.evaluationId,
        evaluation.evidenceMemoryIds,
        memories,
      );
      const latestEvidence = evidence.at(-1);
      if (
        latestSetting === undefined ||
        latestEvidence?.memoryId !== latestSetting.memory.memoryId
      ) {
        throw new TypeError('Evaluation projection must use the latest evaluation_set memory');
      }
      if (
        evaluation.levelId !== latestSetting.levelId ||
        evaluation.updatedSequence !== latestSetting.memory.sequence
      ) {
        throw new TypeError('Evaluation projection must match its latest level and sequence');
      }
      projectedKeys.add(key);
    }
  }

  for (const key of latestSettings.keys()) {
    if (!projectedKeys.has(key)) {
      throw new TypeError('Every memory evaluation_set must have a current projection');
    }
  }
}

function validateOpenMatters(
  state: GameState,
  characterIds: ReadonlySet<string>,
  memories: ReadonlyMap<string, CharacterMemoryEvent>,
  matterLifecycle: ReadonlyMap<string, MatterLifecycle>,
): void {
  const openLifecycleIds = [...matterLifecycle.entries()]
    .filter(([, lifecycle]) => lifecycle.open)
    .map(([matterId]) => matterId);
  if (new Set(openLifecycleIds).size !== openLifecycleIds.length) {
    throw new TypeError('GameState memory matter effects must not contain duplicate IDs');
  }
  if (openLifecycleIds.length !== state.openMatters.length) {
    throw new TypeError('GameState.openMatters must match unresolved memory effects');
  }
  for (const matter of state.openMatters) {
    const lifecycle = matterLifecycle.get(matter.matterId);
    if (
      lifecycle === undefined ||
      !lifecycle.open ||
      lifecycle.characterId !== matter.characterId ||
      lifecycle.openedByMemoryId !== matter.openedByMemoryId ||
      !characterIds.has(matter.characterId) ||
      !memories.get(matter.openedByMemoryId)?.topicIds.includes(matter.topicId)
    ) {
      throw new TypeError('Open matters must reference their matching unresolved memory effect');
    }
  }
}

export function validateGameStateReferences(state: GameState): void {
  const factIds = new Set(Object.keys(state.confirmedFacts));
  const characterIds = new Set(state.characterStates.map((item) => item.characterId));
  const memories = new Map(state.memories.map((item) => [item.memoryId, item]));
  const characterKnowledgeKeys = collectCharacterKnowledgeKeys(state);

  validateKnowledge(state, factIds, characterIds);
  const matterLifecycle = validateMemories(
    state,
    characterIds,
    memories,
    factIds,
    characterKnowledgeKeys,
  );

  validateEvaluationProjections(state, memories);
  validateOpenMatters(state, characterIds, memories, matterLifecycle);
}
