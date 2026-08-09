import type {
  CharacterMemoryEffect,
  CharacterMemoryEvent,
  CharacterState,
  DomainEvent,
  EvaluationLevelId,
  FactId,
  GameState,
  KnowledgeSource,
  MatterId,
  MemoryRelationKind,
  MemorySalience,
  MemorySemanticId,
  SceneId,
  TopicId,
} from '@longzhong/contracts';
import { stableId } from '@longzhong/contracts';

import { FIRST_SLICE_EVALUATION_ID, FIRST_SLICE_RELIABILITY_TOPIC_ID } from './constants';

interface MatterChange {
  readonly kind: 'open' | 'resolve';
  readonly matterId: MatterId;
  readonly dueSceneId?: SceneId | null;
}

export interface MemorySpec {
  readonly characterId: string;
  readonly semanticId: MemorySemanticId;
  readonly topicIds?: readonly TopicId[];
  readonly salience?: MemorySalience;
  readonly knowledgeFactIds?: readonly FactId[];
  readonly knowledgeSource?: KnowledgeSource;
  readonly evaluationLevelId?: EvaluationLevelId;
  readonly matterChange?: MatterChange;
  readonly matterTopicId?: TopicId;
  readonly relationKind?: MemoryRelationKind;
}

function memoryId(characterId: string, sequence: number) {
  return stableId.memory(`memory.${characterId}.${sequence}`);
}

function latestCharacterMemory(state: GameState, characterId: string) {
  for (let index = state.memories.length - 1; index >= 0; index -= 1) {
    const memory = state.memories[index];
    if (memory?.characterId === characterId) return memory;
  }
  return null;
}

function ensureCharacterState(
  states: readonly CharacterState[],
  characterId: ReturnType<typeof stableId.character>,
): readonly CharacterState[] {
  if (states.some((state) => state.characterId === characterId)) return states;
  return [...states, { characterId, evaluations: [] }];
}

function missingKnowledgeFacts(state: GameState, characterId: string, factIds: readonly FactId[]) {
  return factIds.filter(
    (factId) =>
      !state.knowledge.some(
        (record) =>
          record.knower.kind === 'character' &&
          record.knower.characterId === characterId &&
          record.factId === factId,
      ),
  );
}

function buildEffects(
  knownFactIds: readonly FactId[],
  evaluationLevelId: EvaluationLevelId | undefined,
  matterChange: MatterChange | undefined,
): readonly CharacterMemoryEffect[] {
  const effects: CharacterMemoryEffect[] = knownFactIds.map((factId) => ({
    kind: 'knowledge_acquired',
    factId,
  }));
  if (evaluationLevelId !== undefined) {
    effects.push({
      kind: 'evaluation_set',
      evaluationId: FIRST_SLICE_EVALUATION_ID,
      levelId: evaluationLevelId,
    });
  }
  if (matterChange !== undefined) {
    effects.push({
      kind: matterChange.kind === 'open' ? 'matter_opened' : 'matter_resolved',
      matterId: matterChange.matterId,
    });
  }
  return effects;
}

function updateEvaluation(
  states: readonly CharacterState[],
  characterId: ReturnType<typeof stableId.character>,
  levelId: EvaluationLevelId | undefined,
  newMemoryId: ReturnType<typeof stableId.memory>,
  sequence: number,
): readonly CharacterState[] {
  if (levelId === undefined) return states;
  return states.map((character) => {
    if (character.characterId !== characterId) return character;
    const current = character.evaluations.find(
      (evaluation) => evaluation.evaluationId === FIRST_SLICE_EVALUATION_ID,
    );
    const next = {
      evaluationId: FIRST_SLICE_EVALUATION_ID,
      levelId,
      evidenceMemoryIds: [...(current?.evidenceMemoryIds ?? []), newMemoryId],
      updatedSequence: sequence,
    };
    return {
      ...character,
      evaluations: [
        ...character.evaluations.filter(
          (evaluation) => evaluation.evaluationId !== FIRST_SLICE_EVALUATION_ID,
        ),
        next,
      ],
    };
  });
}

function updateOpenMatters(
  state: GameState,
  characterId: ReturnType<typeof stableId.character>,
  newMemoryId: ReturnType<typeof stableId.memory>,
  matterChange: MatterChange | undefined,
  topicId: TopicId,
) {
  if (matterChange === undefined) return state.openMatters;
  if (matterChange.kind === 'resolve') {
    return state.openMatters.filter((matter) => matter.matterId !== matterChange.matterId);
  }
  if (state.openMatters.some((matter) => matter.matterId === matterChange.matterId)) {
    return state.openMatters;
  }
  return [
    ...state.openMatters,
    {
      matterId: matterChange.matterId,
      characterId,
      kind: 'follow_up' as const,
      topicId,
      openedByMemoryId: newMemoryId,
      dueSceneId: matterChange.dueSceneId ?? null,
    },
  ];
}

export function appendCharacterMemory(
  state: GameState,
  event: DomainEvent,
  sourceState: GameState,
  spec: MemorySpec,
): GameState {
  const characterId = stableId.character(spec.characterId);
  const newMemoryId = memoryId(spec.characterId, event.sequence);
  const knowledgeFactIds = missingKnowledgeFacts(state, characterId, spec.knowledgeFactIds ?? []);
  const previous = latestCharacterMemory(state, characterId);
  const characterStates = ensureCharacterState(state.characterStates, characterId);
  const effects = buildEffects(knowledgeFactIds, spec.evaluationLevelId, spec.matterChange);
  const memory: CharacterMemoryEvent = {
    memoryId: newMemoryId,
    characterId,
    sourceEventId: event.eventId,
    contentVersion: state.contentVersion,
    chapterId: sourceState.chapterId,
    actId: sourceState.actId,
    sceneId: sourceState.sceneId,
    semanticId: spec.semanticId,
    topicIds: spec.topicIds ?? [FIRST_SLICE_RELIABILITY_TOPIC_ID],
    salience: spec.salience ?? 'normal',
    sequence: event.sequence,
    relation:
      previous !== null && spec.relationKind !== undefined
        ? { kind: spec.relationKind, targetMemoryId: previous.memoryId }
        : null,
    effects,
  };

  return {
    ...state,
    knowledge: [
      ...state.knowledge,
      ...knowledgeFactIds.map((factId) => ({
        knower: { kind: 'character' as const, characterId },
        factId,
        source: spec.knowledgeSource ?? ('witnessed' as const),
        sourceEventId: event.eventId,
        acquiredSequence: event.sequence,
      })),
    ],
    characterStates: updateEvaluation(
      characterStates,
      characterId,
      spec.evaluationLevelId,
      newMemoryId,
      event.sequence,
    ),
    memories: [...state.memories, memory],
    openMatters: updateOpenMatters(
      state,
      characterId,
      newMemoryId,
      spec.matterChange,
      spec.matterTopicId ?? FIRST_SLICE_RELIABILITY_TOPIC_ID,
    ),
  };
}
