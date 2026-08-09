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

type ContentCatalog = Omit<ChapterContentBundle, 'aiContext' | 'playerContext' | 'presentation'>;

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

function parseChapterSummary(value: unknown): ContentPlayerContext['chapterSummary'] {
  const context = 'ContentPlayerContext.chapterSummary';
  const object = readObject(value, context);
  assertExactKeys(object, ['title', 'subtitle', 'premise', 'startLabel'], context);
  return {
    title: readString(object.title, `${context}.title`, { minLength: 1, maxLength: 80 }),
    subtitle: readString(object.subtitle, `${context}.subtitle`, {
      minLength: 1,
      maxLength: 120,
    }),
    premise: readString(object.premise, `${context}.premise`, {
      minLength: 1,
      maxLength: 280,
    }),
    startLabel: readString(object.startLabel, `${context}.startLabel`, {
      minLength: 1,
      maxLength: 40,
    }),
  };
}

function parseRoleDisplays(value: unknown): ContentPlayerContext['roleDisplays'] {
  const context = 'ContentPlayerContext.roleDisplays';
  const displays = readArray(value, context, { maxLength: 20 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const display = readObject(item, itemContext);
    assertExactKeys(display, ['roleId', 'label'], itemContext);
    return {
      roleId: stableId.role(display.roleId),
      label: readString(display.label, `${itemContext}.label`, { maxLength: 80 }),
    };
  });
  assertUniqueIds(
    displays.map((display) => display.roleId),
    context,
  );
  return displays;
}

function parseDutyDisplays(value: unknown): ContentPlayerContext['dutyDisplays'] {
  const context = 'ContentPlayerContext.dutyDisplays';
  const displays = readArray(value, context, { maxLength: 50 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const display = readObject(item, itemContext);
    assertExactKeys(display, ['dutyId', 'label', 'summary'], itemContext);
    return {
      dutyId: stableId.duty(display.dutyId),
      label: readString(display.label, `${itemContext}.label`, { minLength: 1, maxLength: 80 }),
      summary: readString(display.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
    };
  });
  assertUniqueIds(
    displays.map((display) => display.dutyId),
    context,
  );
  return displays;
}

function parseMatterDisplays(value: unknown): ContentPlayerContext['matterDisplays'] {
  const context = 'ContentPlayerContext.matterDisplays';
  const displays = readArray(value, context, { maxLength: 50 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const display = readObject(item, itemContext);
    assertExactKeys(display, ['matterId', 'label', 'summary'], itemContext);
    return {
      matterId: stableId.matter(display.matterId),
      label: readString(display.label, `${itemContext}.label`, { minLength: 1, maxLength: 80 }),
      summary: readString(display.summary, `${itemContext}.summary`, {
        minLength: 1,
        maxLength: 240,
      }),
    };
  });
  assertUniqueIds(
    displays.map((display) => display.matterId),
    context,
  );
  return displays;
}

function parseHistoryEntries(value: unknown): ContentPlayerContext['historyEntries'] {
  const context = 'ContentPlayerContext.historyEntries';
  const entries = readArray(value, context, { maxLength: 50 }).map((item, index) => {
    const itemContext = `${context}[${index}]`;
    const entry = readObject(item, itemContext);
    assertExactKeys(
      entry,
      ['historyEntryId', 'title', 'recordedText', 'playerMarginText', 'unlockedByFactId'],
      itemContext,
    );
    const historyEntryId = parseStableId<'ContentHistoryEntryId'>(
      entry.historyEntryId,
      `${itemContext}.historyEntryId`,
    );
    if (!historyEntryId.startsWith('history-entry.')) {
      throw new TypeError(`${itemContext}.historyEntryId must start with 'history-entry.'`);
    }
    return {
      historyEntryId,
      title: readString(entry.title, `${itemContext}.title`, { minLength: 1, maxLength: 80 }),
      recordedText: readString(entry.recordedText, `${itemContext}.recordedText`, {
        minLength: 1,
        maxLength: 320,
      }),
      playerMarginText: readString(entry.playerMarginText, `${itemContext}.playerMarginText`, {
        minLength: 1,
        maxLength: 320,
      }),
      unlockedByFactId: stableId.fact(entry.unlockedByFactId),
    };
  });
  assertUniqueIds(
    entries.map((entry) => entry.historyEntryId),
    context,
  );
  return entries;
}

function parseRecap(value: unknown): ContentPlayerContext['recap'] {
  const context = 'ContentPlayerContext.recap';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['sceneId', 'availableWhenFactId', 'leadingLineIds', 'selectors', 'trailingLineIds'],
    context,
  );
  const selectors = readArray(object.selectors, `${context}.selectors`, { maxLength: 20 }).map(
    selector,
  );
  assertUniqueIds(
    selectors.map((item) => item.factId),
    `${context}.selectors`,
  );
  return {
    sceneId: stableId.scene(object.sceneId),
    availableWhenFactId: stableId.fact(object.availableWhenFactId),
    leadingLineIds: lineIds(object.leadingLineIds, `${context}.leadingLineIds`),
    selectors,
    trailingLineIds: lineIds(object.trailingLineIds, `${context}.trailingLineIds`),
  };
}

export function parseContentPlayerContext(
  value: unknown,
  catalog: ContentCatalog,
): ContentPlayerContext {
  const object = readObject(value, 'ContentPlayerContext');
  assertExactKeys(
    object,
    ['chapterSummary', 'roleDisplays', 'dutyDisplays', 'matterDisplays', 'historyEntries', 'recap'],
    'ContentPlayerContext',
  );
  const playerContext = {
    chapterSummary: parseChapterSummary(object.chapterSummary),
    roleDisplays: parseRoleDisplays(object.roleDisplays),
    dutyDisplays: parseDutyDisplays(object.dutyDisplays),
    matterDisplays: parseMatterDisplays(object.matterDisplays),
    historyEntries: parseHistoryEntries(object.historyEntries),
    recap: parseRecap(object.recap),
  };
  assertLineReferences(playerContext, catalog);
  return playerContext;
}
