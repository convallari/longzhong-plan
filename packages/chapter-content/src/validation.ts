import {
  assertExactKeys,
  parseStableId,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
  stableId,
} from '@longzhong/contracts';

import { CONTENT_BUNDLE_SCHEMA_VERSION, CONTENT_LINE_KINDS, CONTENT_OPTION_KINDS } from './schema';
import { parseContentAiContext } from './ai-context-validation';
import { parseContentPlayerContext } from './player-context-validation';
import type {
  ChapterContentBundle,
  ContentChoiceOption,
  ContentChoiceSet,
  ContentChoiceSetId,
  ContentLine,
  ContentLineId,
  ContentScene,
  ContentSelectionId,
  ContentSpeaker,
  ContentSpeakerId,
  ContentVariant,
  ContentVariantId,
} from './schema';
import { parseContentPresentation } from './presentation-validation';

type ContentCatalog = Omit<ChapterContentBundle, 'aiContext' | 'playerContext' | 'presentation'>;

function parsePrefixedId<Name extends string>(
  value: unknown,
  context: string,
  prefix: string,
): string & { readonly __brand: Name } {
  const id = parseStableId<Name>(value, context);
  if (!id.startsWith(prefix)) {
    throw new TypeError(`${context} must start with '${prefix}'`);
  }
  return id;
}

function parseLineId(value: unknown, context: string): ContentLineId {
  return parsePrefixedId<'ContentLineId'>(value, context, 'line.');
}

function parseSpeakerId(value: unknown, context: string): ContentSpeakerId {
  return parseStableId<'ContentSpeakerId'>(value, context);
}

function parseChoiceSetId(value: unknown, context: string): ContentChoiceSetId {
  return parsePrefixedId<'ContentChoiceSetId'>(value, context, 'choice-set.');
}

function parseSelectionId(
  value: unknown,
  context: string,
  kind: ContentChoiceOption['kind'],
): ContentSelectionId | null {
  if (kind === 'action' || kind === 'continue') {
    if (value !== null) {
      throw new TypeError(`${context} must be null for an action option`);
    }
    return null;
  }
  return parsePrefixedId<'ContentSelectionId'>(value, context, 'intent.');
}

function parseVariantId(value: unknown, context: string): ContentVariantId {
  return parsePrefixedId<'ContentVariantId'>(value, context, 'variant.');
}

function parseUniqueIds<T extends string>(
  value: unknown,
  context: string,
  parser: (item: unknown, itemContext: string) => T,
  maxLength = 500,
): readonly T[] {
  const result = readArray(value, context, { maxLength }).map((item, index) =>
    parser(item, `${context}[${index}]`),
  );
  if (new Set(result).size !== result.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
  return result;
}

function parseSpeaker(value: unknown, index: number): ContentSpeaker {
  const context = `ChapterContentBundle.speakers[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['speakerId', 'displayName', 'aiPersona', 'speechStyle'], context);
  return {
    speakerId: parseSpeakerId(object.speakerId, `${context}.speakerId`),
    displayName: readString(object.displayName, `${context}.displayName`, { maxLength: 40 }),
    aiPersona: readString(object.aiPersona, `${context}.aiPersona`, {
      minLength: 1,
      maxLength: 600,
    }),
    speechStyle: readString(object.speechStyle, `${context}.speechStyle`, {
      minLength: 1,
      maxLength: 360,
    }),
  };
}

function parseLine(value: unknown, index: number): ContentLine {
  const context = `ChapterContentBundle.lines[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['lineId', 'kind', 'speakerId', 'text'], context);
  const kind = readEnum(object.kind, CONTENT_LINE_KINDS, `${context}.kind`);
  const speakerId =
    object.speakerId === null ? null : parseSpeakerId(object.speakerId, `${context}.speakerId`);

  if ((kind === 'dialogue' || kind === 'thought') && speakerId === null) {
    throw new TypeError(`${context}.speakerId is required for ${kind}`);
  }
  if ((kind === 'narration' || kind === 'system') && speakerId !== null) {
    throw new TypeError(`${context}.speakerId must be null for ${kind}`);
  }

  return {
    lineId: parseLineId(object.lineId, `${context}.lineId`),
    kind,
    speakerId,
    text: readString(object.text, `${context}.text`, { maxLength: 1_200 }),
  };
}

function parseOption(value: unknown, context: string): ContentChoiceOption {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['candidateId', 'actionId', 'kind', 'selectionId', 'label', 'summary', 'lineIds'],
    context,
  );
  const kind = readEnum(object.kind, CONTENT_OPTION_KINDS, `${context}.kind`);
  return {
    candidateId: stableId.interactionCandidate(object.candidateId),
    actionId: stableId.action(object.actionId),
    kind,
    selectionId: parseSelectionId(object.selectionId, `${context}.selectionId`, kind),
    label: readString(object.label, `${context}.label`, { maxLength: 120 }),
    summary:
      object.summary === null
        ? null
        : readString(object.summary, `${context}.summary`, { maxLength: 360 }),
    lineIds: parseUniqueIds(object.lineIds, `${context}.lineIds`, parseLineId, 20),
  };
}

function parseChoiceSet(value: unknown, index: number): ContentChoiceSet {
  const context = `ChapterContentBundle.choiceSets[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['choiceSetId', 'sceneId', 'options'], context);
  const options = readArray(object.options, `${context}.options`, { maxLength: 12 }).map(
    (option, optionIndex) => parseOption(option, `${context}.options[${optionIndex}]`),
  );
  if (options.length < 1) {
    throw new RangeError(`${context}.options must contain at least one action`);
  }
  return {
    choiceSetId: parseChoiceSetId(object.choiceSetId, `${context}.choiceSetId`),
    sceneId: stableId.scene(object.sceneId),
    options,
  };
}

function parseVariant(value: unknown, index: number): ContentVariant {
  const context = `ChapterContentBundle.variants[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['variantId', 'sceneId', 'label', 'lineIds'], context);
  return {
    variantId: parseVariantId(object.variantId, `${context}.variantId`),
    sceneId: stableId.scene(object.sceneId),
    label: readString(object.label, `${context}.label`, { maxLength: 120 }),
    lineIds: parseUniqueIds(object.lineIds, `${context}.lineIds`, parseLineId, 40),
  };
}

function parseScene(value: unknown, index: number): ContentScene {
  const context = `ChapterContentBundle.scenes[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['sceneId', 'actId', 'title', 'lineIds', 'choiceSetIds', 'variantIds'],
    context,
  );
  return {
    sceneId: stableId.scene(object.sceneId),
    actId: stableId.act(object.actId),
    title: readString(object.title, `${context}.title`, { maxLength: 100 }),
    lineIds: parseUniqueIds(object.lineIds, `${context}.lineIds`, parseLineId),
    choiceSetIds: parseUniqueIds(
      object.choiceSetIds,
      `${context}.choiceSetIds`,
      parseChoiceSetId,
      30,
    ),
    variantIds: parseUniqueIds(object.variantIds, `${context}.variantIds`, parseVariantId, 50),
  };
}

function assertUnique<T>(items: readonly T[], id: (item: T) => string, context: string): void {
  const ids = items.map(id);
  if (new Set(ids).size !== ids.length) {
    throw new TypeError(`${context} must not contain duplicate IDs`);
  }
}

interface ReferenceIndex {
  readonly speakerIds: ReadonlySet<string>;
  readonly lineIds: ReadonlySet<string>;
  readonly scenes: ReadonlyMap<string, ContentScene>;
  readonly choiceSets: ReadonlyMap<string, ContentChoiceSet>;
  readonly variants: ReadonlyMap<string, ContentVariant>;
}

function buildReferenceIndex(bundle: ContentCatalog): ReferenceIndex {
  return {
    speakerIds: new Set(bundle.speakers.map((speaker) => speaker.speakerId)),
    lineIds: new Set(bundle.lines.map((line) => line.lineId)),
    scenes: new Map(bundle.scenes.map((scene) => [scene.sceneId, scene])),
    choiceSets: new Map(bundle.choiceSets.map((set) => [set.choiceSetId, set])),
    variants: new Map(bundle.variants.map((variant) => [variant.variantId, variant])),
  };
}

function countReference(counts: Map<string, number>, id: string): void {
  counts.set(id, (counts.get(id) ?? 0) + 1);
}

function assertBaseReferences(bundle: ContentCatalog, index: ReferenceIndex): void {
  if (!index.scenes.has(bundle.entrySceneId)) {
    throw new TypeError('ChapterContentBundle.entrySceneId must reference a declared scene');
  }
  for (const line of bundle.lines) {
    if (line.speakerId !== null && !index.speakerIds.has(line.speakerId)) {
      throw new TypeError(`${line.lineId} references an unknown speaker`);
    }
  }
}

function assertSceneReferences(bundle: ContentCatalog, index: ReferenceIndex): void {
  const lineOwners = new Map<string, number>();
  const choiceSetOwners = new Map<string, number>();
  const variantOwners = new Map<string, number>();
  for (const scene of bundle.scenes) {
    for (const lineId of scene.lineIds) {
      if (!index.lineIds.has(lineId)) {
        throw new TypeError(`${scene.sceneId} references unknown ${lineId}`);
      }
      countReference(lineOwners, lineId);
    }
    for (const choiceSetId of scene.choiceSetIds) {
      const choiceSet = index.choiceSets.get(choiceSetId);
      if (!choiceSet || choiceSet.sceneId !== scene.sceneId) {
        throw new TypeError(`${scene.sceneId} references an invalid choice set ${choiceSetId}`);
      }
      countReference(choiceSetOwners, choiceSetId);
    }
    for (const variantId of scene.variantIds) {
      const variant = index.variants.get(variantId);
      if (!variant || variant.sceneId !== scene.sceneId) {
        throw new TypeError(`${scene.sceneId} references an invalid variant ${variantId}`);
      }
      countReference(variantOwners, variantId);
    }
  }
  assertExactlyOneOwner(bundle.lines, (line) => line.lineId, lineOwners, 'line');
  assertExactlyOneOwner(bundle.choiceSets, (set) => set.choiceSetId, choiceSetOwners, 'choice set');
  assertExactlyOneOwner(bundle.variants, (variant) => variant.variantId, variantOwners, 'variant');
}

function assertExactlyOneOwner<T>(
  items: readonly T[],
  id: (item: T) => string,
  owners: ReadonlyMap<string, number>,
  kind: string,
): void {
  for (const item of items) {
    const itemId = id(item);
    if (owners.get(itemId) !== 1) {
      throw new TypeError(`${itemId} must belong to exactly one scene as a ${kind}`);
    }
  }
}

function assertLineBelongsToScene(
  lineId: string,
  ownerId: string,
  scene: ContentScene,
  index: ReferenceIndex,
): void {
  if (!index.lineIds.has(lineId)) {
    throw new TypeError(`${ownerId} references unknown ${lineId}`);
  }
  if (!scene.lineIds.includes(lineId as ContentLineId)) {
    throw new TypeError(`${ownerId} references ${lineId} outside its owning scene`);
  }
}

function assertChoiceReferences(bundle: ContentCatalog, index: ReferenceIndex): void {
  const actionIds = new Set<string>();
  const candidateIds = new Set<string>();
  for (const choiceSet of bundle.choiceSets) {
    const scene = index.scenes.get(choiceSet.sceneId);
    if (!scene) {
      throw new TypeError(`${choiceSet.choiceSetId} references an unknown scene`);
    }
    for (const option of choiceSet.options) {
      if (candidateIds.has(option.candidateId)) {
        throw new TypeError(`${option.candidateId} must be globally unique in the content bundle`);
      }
      candidateIds.add(option.candidateId);
      if (actionIds.has(option.actionId)) {
        throw new TypeError(`${option.actionId} must be globally unique in the content bundle`);
      }
      actionIds.add(option.actionId);
      for (const lineId of option.lineIds) {
        assertLineBelongsToScene(lineId, option.actionId, scene, index);
      }
    }
  }
}

function assertVariantReferences(bundle: ContentCatalog, index: ReferenceIndex): void {
  for (const variant of bundle.variants) {
    const scene = index.scenes.get(variant.sceneId);
    if (!scene) {
      throw new TypeError(`${variant.variantId} references an unknown scene`);
    }
    for (const lineId of variant.lineIds) {
      assertLineBelongsToScene(lineId, variant.variantId, scene, index);
    }
  }
}

function assertReferences(bundle: ContentCatalog): void {
  const index = buildReferenceIndex(bundle);
  assertBaseReferences(bundle, index);
  assertSceneReferences(bundle, index);
  assertChoiceReferences(bundle, index);
  assertVariantReferences(bundle, index);
}

export function parseChapterContentBundle(value: unknown): ChapterContentBundle {
  const object = readObject(value, 'ChapterContentBundle');
  assertExactKeys(
    object,
    [
      'schemaVersion',
      'contentVersion',
      'chapterId',
      'entrySceneId',
      'speakers',
      'lines',
      'scenes',
      'choiceSets',
      'variants',
      'presentation',
      'playerContext',
      'aiContext',
    ],
    'ChapterContentBundle',
  );
  const version = readInteger(object.schemaVersion, 'ChapterContentBundle.schemaVersion');
  if (version !== CONTENT_BUNDLE_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported chapter content schema version: ${version}`);
  }

  const catalog = {
    schemaVersion: CONTENT_BUNDLE_SCHEMA_VERSION,
    contentVersion: parseStableId(object.contentVersion, 'ChapterContentBundle.contentVersion'),
    chapterId: stableId.chapter(object.chapterId),
    entrySceneId: stableId.scene(object.entrySceneId),
    speakers: readArray(object.speakers, 'ChapterContentBundle.speakers', {
      maxLength: 100,
    }).map(parseSpeaker),
    lines: readArray(object.lines, 'ChapterContentBundle.lines', { maxLength: 5_000 }).map(
      parseLine,
    ),
    scenes: readArray(object.scenes, 'ChapterContentBundle.scenes', { maxLength: 500 }).map(
      parseScene,
    ),
    choiceSets: readArray(object.choiceSets, 'ChapterContentBundle.choiceSets', {
      maxLength: 1_000,
    }).map(parseChoiceSet),
    variants: readArray(object.variants, 'ChapterContentBundle.variants', {
      maxLength: 2_000,
    }).map(parseVariant),
  };
  assertUnique(catalog.speakers, (speaker) => speaker.speakerId, 'ChapterContentBundle.speakers');
  assertUnique(catalog.lines, (line) => line.lineId, 'ChapterContentBundle.lines');
  assertUnique(catalog.scenes, (scene) => scene.sceneId, 'ChapterContentBundle.scenes');
  assertUnique(
    catalog.choiceSets,
    (choiceSet) => choiceSet.choiceSetId,
    'ChapterContentBundle.choiceSets',
  );
  assertUnique(catalog.variants, (variant) => variant.variantId, 'ChapterContentBundle.variants');
  assertReferences(catalog);

  const playerContext = parseContentPlayerContext(object.playerContext, catalog);
  return {
    ...catalog,
    presentation: parseContentPresentation(object.presentation, catalog, playerContext),
    playerContext,
    aiContext: parseContentAiContext(object.aiContext),
  };
}
