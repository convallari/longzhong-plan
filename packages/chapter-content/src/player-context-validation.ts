import {
  assertExactKeys,
  parseJsonValue,
  parseStableId,
  readArray,
  readEnum,
  readObject,
  readString,
  stableId,
} from '@longzhong/contracts';

import type {
  ChapterContentBundle,
  ContentLineId,
  ContentPlayerContext,
  ContentRecapLineSelection,
  ContentRecapLineSelector,
} from './schema';

type ContentCatalog = Omit<ChapterContentBundle, 'playerContext' | 'presentation'>;

function lineId(value: unknown, context: string): ContentLineId {
  const id = parseStableId<'ContentLineId'>(value, context);
  if (!id.startsWith('line.')) throw new TypeError(`${context} must start with 'line.'`);
  return id;
}

function lineIds(value: unknown, context: string): readonly ContentLineId[] {
  const ids = readArray(value, context, { maxLength: 50 }).map((item, index) =>
    lineId(item, `${context}[${index}]`),
  );
  if (new Set(ids).size !== ids.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
  return ids;
}

function selection(value: unknown, context: string): ContentRecapLineSelection {
  const object = readObject(value, context);
  assertExactKeys(object, ['value', 'lineIds'], context);
  return {
    value: parseJsonValue(object.value, `${context}.value`),
    lineIds: lineIds(object.lineIds, `${context}.lineIds`),
  };
}

function selector(value: unknown, index: number): ContentRecapLineSelector {
  const context = `ContentPlayerContext.recap.selectors[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['factId', 'source', 'absentLineIds', 'selections'], context);
  const selections = readArray(object.selections, `${context}.selections`, {
    minLength: 1,
    maxLength: 30,
  }).map((item, selectionIndex) => selection(item, `${context}.selections[${selectionIndex}]`));
  const values = selections.map((item) => JSON.stringify(item.value));
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context}.selections must not contain duplicate values`);
  }
  return {
    factId: stableId.fact(object.factId),
    source: readEnum(object.source, ['player_knowledge'] as const, `${context}.source`),
    absentLineIds: lineIds(object.absentLineIds, `${context}.absentLineIds`),
    selections,
  };
}

function assertUniqueIds(ids: readonly string[], context: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

function assertLineReferences(context: ContentPlayerContext, catalog: ContentCatalog): void {
  const knownLineIds = new Set(catalog.lines.map((line) => line.lineId));
  const scene = catalog.scenes.find((candidate) => candidate.sceneId === context.recap.sceneId);
  if (scene === undefined) {
    throw new TypeError(`ContentPlayerContext references unknown ${context.recap.sceneId}`);
  }
  const referenced = [
    ...context.recap.leadingLineIds,
    ...context.recap.selectors.flatMap((item) => [
      ...item.absentLineIds,
      ...item.selections.flatMap((itemSelection) => itemSelection.lineIds),
    ]),
    ...context.recap.trailingLineIds,
  ];
  for (const id of referenced) {
    if (!knownLineIds.has(id)) throw new TypeError(`ContentPlayerContext references unknown ${id}`);
    if (!scene.lineIds.includes(id)) {
      throw new TypeError(`ContentPlayerContext ${id} is outside its recap scene`);
    }
  }
}

export function parseContentPlayerContext(
  value: unknown,
  catalog: ContentCatalog,
): ContentPlayerContext {
  const object = readObject(value, 'ContentPlayerContext');
  assertExactKeys(object, ['roleDisplays', 'dutyDisplays', 'recap'], 'ContentPlayerContext');
  const roleDisplays = readArray(object.roleDisplays, 'ContentPlayerContext.roleDisplays', {
    maxLength: 20,
  }).map((item, index) => {
    const itemContext = `ContentPlayerContext.roleDisplays[${index}]`;
    const display = readObject(item, itemContext);
    assertExactKeys(display, ['roleId', 'label'], itemContext);
    return {
      roleId: stableId.role(display.roleId),
      label: readString(display.label, `${itemContext}.label`, { maxLength: 80 }),
    };
  });
  assertUniqueIds(
    roleDisplays.map((display) => display.roleId),
    'ContentPlayerContext.roleDisplays',
  );

  const dutyDisplays = readArray(object.dutyDisplays, 'ContentPlayerContext.dutyDisplays', {
    maxLength: 50,
  }).map((item, index) => {
    const itemContext = `ContentPlayerContext.dutyDisplays[${index}]`;
    const display = readObject(item, itemContext);
    assertExactKeys(display, ['dutyId', 'label', 'summary'], itemContext);
    return {
      dutyId: stableId.duty(display.dutyId),
      label: readString(display.label, `${itemContext}.label`, { maxLength: 80 }),
      summary: readString(display.summary, `${itemContext}.summary`, { maxLength: 240 }),
    };
  });
  assertUniqueIds(
    dutyDisplays.map((display) => display.dutyId),
    'ContentPlayerContext.dutyDisplays',
  );

  const rawRecap = readObject(object.recap, 'ContentPlayerContext.recap');
  assertExactKeys(
    rawRecap,
    ['sceneId', 'availableWhenFactId', 'leadingLineIds', 'selectors', 'trailingLineIds'],
    'ContentPlayerContext.recap',
  );
  const selectors = readArray(rawRecap.selectors, 'ContentPlayerContext.recap.selectors', {
    maxLength: 20,
  }).map(selector);
  assertUniqueIds(
    selectors.map((item) => item.factId),
    'ContentPlayerContext.recap.selectors',
  );
  const playerContext = {
    roleDisplays,
    dutyDisplays,
    recap: {
      sceneId: stableId.scene(rawRecap.sceneId),
      availableWhenFactId: stableId.fact(rawRecap.availableWhenFactId),
      leadingLineIds: lineIds(rawRecap.leadingLineIds, 'ContentPlayerContext.recap.leadingLineIds'),
      selectors,
      trailingLineIds: lineIds(
        rawRecap.trailingLineIds,
        'ContentPlayerContext.recap.trailingLineIds',
      ),
    },
  };
  assertLineReferences(playerContext, catalog);
  return playerContext;
}
