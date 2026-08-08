import { describe, expect, it } from 'vitest';

import { parseGameState } from '../../packages/contracts/src/index';

function validState(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    contentVersion: 'longzhong_content_002',
    chapterId: 'longzhong',
    actId: 'act.longzhong.second-visit',
    sceneId: 'scene.act3.return-report',
    confirmedFacts: { 'fact.zhuge.heard-answer': true },
    consumedActionIds: ['action.act3.answer-cultivator'],
    processedCommandIds: ['command.answer.001'],
    playerState: { roleId: 'role.liu-bei-personal-guard', dutyIds: [] },
    knowledge: [
      {
        knower: { kind: 'character', characterId: 'zhuge-liang' },
        factId: 'fact.zhuge.heard-answer',
        source: 'witnessed',
        sourceEventId: 'event.answer.001',
        acquiredSequence: 4,
      },
    ],
    characterStates: [
      {
        characterId: 'zhuge-liang',
        evaluations: [
          {
            evaluationId: 'evaluation.zhuge.player-reliability',
            levelId: 'evaluation-level.worth-asking-again',
            evidenceMemoryIds: ['memory.zhuge.answer.001'],
            updatedSequence: 4,
          },
        ],
      },
    ],
    memories: [
      {
        memoryId: 'memory.zhuge.answer.001',
        characterId: 'zhuge-liang',
        sourceEventId: 'event.answer.001',
        contentVersion: 'longzhong_content_002',
        chapterId: 'longzhong',
        actId: 'act.longzhong.second-visit',
        sceneId: 'scene.act3.unnamed-cultivator',
        semanticId: 'memory-semantic.player-answer',
        topicIds: ['topic.rulership.constraints'],
        salience: 'normal',
        sequence: 4,
        relation: null,
        effects: [
          {
            kind: 'knowledge_acquired',
            factId: 'fact.zhuge.heard-answer',
          },
          {
            kind: 'evaluation_set',
            evaluationId: 'evaluation.zhuge.player-reliability',
            levelId: 'evaluation-level.worth-asking-again',
          },
          { kind: 'matter_opened', matterId: 'matter.zhuge.follow-up.001' },
        ],
      },
    ],
    openMatters: [
      {
        matterId: 'matter.zhuge.follow-up.001',
        characterId: 'zhuge-liang',
        kind: 'follow_up',
        topicId: 'topic.rulership.constraints',
        openedByMemoryId: 'memory.zhuge.answer.001',
        dueSceneId: null,
      },
    ],
    sequence: 4,
  };
}

function addLaterEvaluationSetting(state: Record<string, unknown>): void {
  const memories = structuredClone(state.memories) as Record<string, unknown>[];
  memories.push({
    memoryId: 'memory.zhuge.answer.002',
    characterId: 'zhuge-liang',
    sourceEventId: 'event.answer.002',
    contentVersion: 'longzhong_content_002',
    chapterId: 'longzhong',
    actId: 'act.longzhong.second-visit',
    sceneId: 'scene.act3.return-report',
    semanticId: 'memory-semantic.player-reported-accurately',
    topicIds: ['topic.player.reliability'],
    salience: 'high',
    sequence: 5,
    relation: null,
    effects: [
      {
        kind: 'evaluation_set',
        evaluationId: 'evaluation.zhuge.player-reliability',
        levelId: 'evaluation-level.trusted-for-small-task',
      },
    ],
  });
  state.memories = memories;
  state.sequence = 5;
}

describe('GameState v2 referential integrity', () => {
  it('accepts a coherent memory, evaluation, knowledge, and open matter graph', () => {
    const state = parseGameState(validState());
    expect(state.memories[0]?.memoryId).toBe('memory.zhuge.answer.001');
    expect(state.openMatters[0]?.matterId).toBe('matter.zhuge.follow-up.001');
  });

  it('rejects knowledge of a fact that is not confirmed', () => {
    const state = validState();
    const knowledge = structuredClone(state.knowledge) as Record<string, unknown>[];
    knowledge[0] = { ...knowledge[0], factId: 'fact.hidden.missing' };
    state.knowledge = knowledge;
    expect(() => parseGameState(state)).toThrow(/confirmed fact/);
  });

  it('requires a knowledge_acquired effect to use the memory sequence', () => {
    const state = validState();
    const knowledge = structuredClone(state.knowledge) as Record<string, unknown>[];
    knowledge[0] = { ...knowledge[0], acquiredSequence: 3 };
    state.knowledge = knowledge;
    expect(() => parseGameState(state)).toThrow(/match the character knowledge ledger/);
  });

  it('rejects missing or cross-character evaluation evidence', () => {
    const state = validState();
    const characterStates = structuredClone(state.characterStates) as Record<string, unknown>[];
    const first = characterStates[0] as Record<string, unknown>;
    const evaluations = first.evaluations as Record<string, unknown>[];
    evaluations[0] = { ...evaluations[0], evidenceMemoryIds: ['memory.missing'] };
    state.characterStates = characterStates;
    expect(() => parseGameState(state)).toThrow(/evaluated character/);
  });

  it('rejects an open matter that has no matching memory effect', () => {
    const state = validState();
    state.openMatters = [];
    expect(() => parseGameState(state)).toThrow(/must match unresolved/);
  });

  it('rejects a memory relation that does not point to an earlier same-character memory', () => {
    const state = validState();
    const memories = structuredClone(state.memories) as Record<string, unknown>[];
    memories[0] = {
      ...memories[0],
      relation: { kind: 'corrects', targetMemoryId: 'memory.zhuge.answer.001' },
    };
    state.memories = memories;
    expect(() => parseGameState(state)).toThrow(/earlier memory/);
  });
});

describe('GameState v2 evaluation projection integrity', () => {
  it('rejects a later evaluation_set that the current projection ignores', () => {
    const state = validState();
    addLaterEvaluationSetting(state);
    expect(() => parseGameState(state)).toThrow(/latest evaluation_set/);
  });

  it('requires every evaluation_set dimension to have exactly one current projection', () => {
    const state = validState();
    const characterStates = structuredClone(state.characterStates) as Record<string, unknown>[];
    characterStates[0] = { ...characterStates[0], evaluations: [] };
    state.characterStates = characterStates;
    expect(() => parseGameState(state)).toThrow(/must have a current projection/);
  });

  it('requires evaluation evidence to be strictly ordered and end at the latest setting', () => {
    const state = validState();
    addLaterEvaluationSetting(state);
    const characterStates = structuredClone(state.characterStates) as Record<string, unknown>[];
    const character = characterStates[0] as Record<string, unknown>;
    const evaluations = character.evaluations as Record<string, unknown>[];
    evaluations[0] = {
      ...evaluations[0],
      levelId: 'evaluation-level.trusted-for-small-task',
      evidenceMemoryIds: ['memory.zhuge.answer.002', 'memory.zhuge.answer.001'],
      updatedSequence: 5,
    };
    state.characterStates = characterStates;
    expect(() => parseGameState(state)).toThrow(/strictly increasing/);
  });

  it('rejects duplicate IDs and memories ordered after the state sequence', () => {
    const duplicate = validState();
    duplicate.processedCommandIds = ['command.answer.001', 'command.answer.001'];
    expect(() => parseGameState(duplicate)).toThrow(/duplicate/);

    const future = validState();
    const memories = structuredClone(future.memories) as Record<string, unknown>[];
    memories[0] = { ...memories[0], sequence: 5 };
    future.memories = memories;
    expect(() => parseGameState(future)).toThrow(/increasing valid sequences/);
  });

  it('rejects retired metric fields in v2', () => {
    expect(() => parseGameState({ ...validState(), metrics: {} })).toThrow(/unknown fields/);
  });
});
