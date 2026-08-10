import {
  assertExactKeys,
  parseJsonValue,
  readArray,
  readObject,
  readString,
  stableId,
} from '@longzhong/contracts';

import type { ContentAiContext } from './schema';

function assertUnique(ids: readonly string[], context: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

function parseFactDisplays(value: unknown): ContentAiContext['factDisplays'] {
  const context = 'ContentAiContext.factDisplays';
  const displays = readArray(value, context, { maxLength: 100 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const object = readObject(item, itemContext);
    const kind = readString(object.kind, `${itemContext}.kind`, { minLength: 1, maxLength: 20 });
    if (kind === 'player_text') {
      assertExactKeys(object, ['factId', 'kind', 'prefix'], itemContext);
      return {
        factId: stableId.fact(object.factId),
        kind: 'player_text' as const,
        prefix: readString(object.prefix, `${itemContext}.prefix`, {
          minLength: 1,
          maxLength: 80,
        }),
      };
    }
    if (kind !== 'selection') throw new TypeError(`${itemContext}.kind is unsupported`);
    assertExactKeys(object, ['factId', 'kind', 'selections'], itemContext);
    const selections = readArray(object.selections, `${itemContext}.selections`, {
      minLength: 1,
      maxLength: 30,
    }).map((selection, selectionIndex) => {
      const selectionContext = `${itemContext}.selections[${selectionIndex}]`;
      const selectionObject = readObject(selection, selectionContext);
      assertExactKeys(selectionObject, ['value', 'statement'], selectionContext);
      return {
        value: parseJsonValue(selectionObject.value, `${selectionContext}.value`),
        statement: readString(selectionObject.statement, `${selectionContext}.statement`, {
          minLength: 1,
          maxLength: 240,
        }),
      };
    });
    assertUnique(
      selections.map((selection) => JSON.stringify(selection.value)),
      `${itemContext}.selections`,
    );
    return { factId: stableId.fact(object.factId), kind: 'selection' as const, selections };
  });
  assertUnique(
    displays.map((display) => display.factId),
    context,
  );
  return displays;
}

function parseMemoryDisplays(value: unknown): ContentAiContext['memoryDisplays'] {
  const context = 'ContentAiContext.memoryDisplays';
  const displays = readArray(value, context, { maxLength: 100 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const object = readObject(item, itemContext);
    assertExactKeys(object, ['semanticId', 'summary'], itemContext);
    return {
      semanticId: stableId.memorySemantic(object.semanticId),
      summary: readString(object.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 320,
      }),
    };
  });
  assertUnique(
    displays.map((display) => display.semanticId),
    context,
  );
  return displays;
}

function parseEvaluationDisplays(value: unknown): ContentAiContext['evaluationDisplays'] {
  const context = 'ContentAiContext.evaluationDisplays';
  const displays = readArray(value, context, { maxLength: 50 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const object = readObject(item, itemContext);
    assertExactKeys(object, ['levelId', 'summary'], itemContext);
    return {
      levelId: stableId.evaluationLevel(object.levelId),
      summary: readString(object.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
    };
  });
  assertUnique(
    displays.map((display) => display.levelId),
    context,
  );
  return displays;
}

export function parseContentAiContext(value: unknown): ContentAiContext {
  const context = 'ContentAiContext';
  const object = readObject(value, context);
  assertExactKeys(object, ['factDisplays', 'memoryDisplays', 'evaluationDisplays'], context);
  return {
    factDisplays: parseFactDisplays(object.factDisplays),
    memoryDisplays: parseMemoryDisplays(object.memoryDisplays),
    evaluationDisplays: parseEvaluationDisplays(object.evaluationDisplays),
  };
}
