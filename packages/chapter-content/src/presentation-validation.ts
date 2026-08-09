import {
  assertExactKeys,
  parseJsonValue,
  parseStableId,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
  stableId,
} from '@longzhong/contracts';

import type {
  ChapterContentBundle,
  ContentChoiceSetId,
  ContentFactCondition,
  ContentLineId,
  ContentPlayerContext,
  ContentPresentationManifest,
  ContentPresentationPhase,
  ContentPresentationPhaseId,
  ContentSpeakerId,
  ContentVariantId,
  ContentVariantSelection,
  ContentVariantSelector,
} from './schema';
import {
  CONTENT_MEDIA_ASPECT_RATIOS,
  CONTENT_PAGE_TEMPLATES,
  CONTENT_PRESENTATION_SCHEMA_VERSION,
} from './schema';

type ContentCatalog = Omit<ChapterContentBundle, 'playerContext' | 'presentation'>;

const CONDITION_KINDS = ['fact_absent', 'fact_present', 'fact_equals'] as const;
const SELECTOR_SOURCES = ['confirmed_fact', 'player_knowledge'] as const;

function presentationPhaseId(value: unknown): ContentPresentationPhaseId {
  const id = parseStableId<'ContentPresentationPhaseId'>(value, 'ContentPresentationPhase.phaseId');
  if (!id.startsWith('presentation-phase.')) {
    throw new TypeError("ContentPresentationPhase.phaseId must start with 'presentation-phase.'");
  }
  return id;
}

function contentId<Name extends string>(value: unknown, context: string, prefix: string) {
  const id = parseStableId<Name>(value, context);
  if (!id.startsWith(prefix)) throw new TypeError(`${context} must start with '${prefix}'`);
  return id;
}

function parseCondition(value: unknown, index: number): ContentFactCondition {
  const context = `ContentPresentationPhase.conditions[${index}]`;
  const object = readObject(value, context);
  const kind = readEnum(object.kind, CONDITION_KINDS, `${context}.kind`);
  assertExactKeys(
    object,
    kind === 'fact_equals' ? ['kind', 'factId', 'value'] : ['kind', 'factId'],
    context,
  );
  const factId = stableId.fact(object.factId);
  return kind === 'fact_equals'
    ? { kind, factId, value: parseJsonValue(object.value, `${context}.value`) }
    : { kind, factId };
}

function parseSelection(value: unknown, context: string): ContentVariantSelection {
  const object = readObject(value, context);
  assertExactKeys(object, ['value', 'variantId'], context);
  return {
    value: parseJsonValue(object.value, `${context}.value`),
    variantId: contentId<'ContentVariantId'>(object.variantId, `${context}.variantId`, 'variant.'),
  };
}

function parseSelector(value: unknown, index: number): ContentVariantSelector {
  const context = `ContentPresentationPhase.variantSelectors[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['factId', 'source', 'required', 'selections'], context);
  const selections = readArray(object.selections, `${context}.selections`, {
    minLength: 1,
    maxLength: 30,
  }).map((selection, selectionIndex) =>
    parseSelection(selection, `${context}.selections[${selectionIndex}]`),
  );
  const values = selections.map((selection) => JSON.stringify(selection.value));
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context}.selections must not contain duplicate values`);
  }
  return {
    factId: stableId.fact(object.factId),
    source: readEnum(object.source, SELECTOR_SOURCES, `${context}.source`),
    required: readBoolean(object.required, `${context}.required`),
    selections,
  };
}

function parseNullableString(value: unknown, context: string, maxLength: number): string | null {
  return value === null ? null : readString(value, context, { minLength: 1, maxLength });
}

function parsePageMedia(
  value: unknown,
  context: string,
): ContentPresentationPhase['page']['media'] {
  if (value === null) return null;
  const object = readObject(value, context);
  assertExactKeys(object, ['assetId', 'aspectRatio', 'altText'], context);
  return {
    assetId: object.assetId === null ? null : stableId.asset(object.assetId),
    aspectRatio: readEnum(
      object.aspectRatio,
      CONTENT_MEDIA_ASPECT_RATIOS,
      `${context}.aspectRatio`,
    ),
    altText: readString(object.altText, `${context}.altText`, {
      minLength: 1,
      maxLength: 180,
    }),
  };
}

function parsePageObjective(
  value: unknown,
  context: string,
): ContentPresentationPhase['page']['objective'] {
  if (value === null) return null;
  const object = readObject(value, context);
  assertExactKeys(object, ['label', 'summary'], context);
  return {
    label: readString(object.label, `${context}.label`, { minLength: 1, maxLength: 40 }),
    summary: readString(object.summary, `${context}.summary`, {
      minLength: 1,
      maxLength: 160,
    }),
  };
}

function parsePageCharacter(
  value: unknown,
  context: string,
): ContentPresentationPhase['page']['character'] {
  if (value === null) return null;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['speakerId', 'surfaceIdentity', 'relationshipText', 'knownItems', 'knowledgeBoundary'],
    context,
  );
  return {
    speakerId: parseStableId<'ContentSpeakerId'>(object.speakerId, `${context}.speakerId`),
    surfaceIdentity: readString(object.surfaceIdentity, `${context}.surfaceIdentity`, {
      minLength: 1,
      maxLength: 80,
    }),
    relationshipText: readString(object.relationshipText, `${context}.relationshipText`, {
      minLength: 1,
      maxLength: 120,
    }),
    knownItems: readArray(object.knownItems, `${context}.knownItems`, { maxLength: 6 }).map(
      (item, itemIndex) =>
        readString(item, `${context}.knownItems[${itemIndex}]`, {
          minLength: 1,
          maxLength: 100,
        }),
    ),
    knowledgeBoundary: parseNullableString(
      object.knowledgeBoundary,
      `${context}.knowledgeBoundary`,
      160,
    ),
  };
}

function parsePage(value: unknown, context: string): ContentPresentationPhase['page'] {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['template', 'progressLabel', 'media', 'objective', 'character'],
    context,
  );
  return {
    template: readEnum(object.template, CONTENT_PAGE_TEMPLATES, `${context}.template`),
    progressLabel: parseNullableString(object.progressLabel, `${context}.progressLabel`, 40),
    media: parsePageMedia(object.media, `${context}.media`),
    objective: parsePageObjective(object.objective, `${context}.objective`),
    character: parsePageCharacter(object.character, `${context}.character`),
  };
}

function parseIdArray<Name extends string>(
  value: unknown,
  context: string,
  prefix: string,
  maxLength = 50,
) {
  const ids = readArray(value, context, { maxLength }).map((id, index) =>
    contentId<Name>(id, `${context}[${index}]`, prefix),
  );
  if (new Set(ids).size !== ids.length)
    throw new TypeError(`${context} must not contain duplicates`);
  return ids;
}

function parsePhase(value: unknown, index: number): ContentPresentationPhase {
  const context = `ContentPresentationManifest.phases[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'phaseId',
      'sceneId',
      'conditions',
      'lineIds',
      'choiceSetIds',
      'variantIds',
      'variantSelectors',
      'page',
    ],
    context,
  );
  const conditions = readArray(object.conditions, `${context}.conditions`, { maxLength: 20 }).map(
    parseCondition,
  );
  if (new Set(conditions.map((condition) => condition.factId)).size !== conditions.length) {
    throw new TypeError(`${context}.conditions must not repeat fact IDs`);
  }
  const variantSelectors = readArray(object.variantSelectors, `${context}.variantSelectors`, {
    maxLength: 10,
  }).map(parseSelector);
  if (
    new Set(variantSelectors.map((selector) => selector.factId)).size !== variantSelectors.length
  ) {
    throw new TypeError(`${context}.variantSelectors must not repeat fact IDs`);
  }
  return {
    phaseId: presentationPhaseId(object.phaseId),
    sceneId: stableId.scene(object.sceneId),
    conditions,
    lineIds: parseIdArray<'ContentLineId'>(object.lineIds, `${context}.lineIds`, 'line.'),
    choiceSetIds: parseIdArray<'ContentChoiceSetId'>(
      object.choiceSetIds,
      `${context}.choiceSetIds`,
      'choice-set.',
    ),
    variantIds: parseIdArray<'ContentVariantId'>(
      object.variantIds,
      `${context}.variantIds`,
      'variant.',
    ),
    variantSelectors,
    page: parsePage(object.page, `${context}.page`),
  };
}

function playerContextLineIds(context: ContentPlayerContext): readonly ContentLineId[] {
  return [
    ...context.recap.leadingLineIds,
    ...context.recap.selectors.flatMap((selector) => [
      ...selector.absentLineIds,
      ...selector.selections.flatMap((selection) => selection.lineIds),
    ]),
    ...context.recap.trailingLineIds,
  ];
}

function validatePhaseReferences(
  manifest: ContentPresentationManifest,
  catalog: ContentCatalog,
  playerContext: ContentPlayerContext,
) {
  const sceneMap = new Map(catalog.scenes.map((scene) => [scene.sceneId, scene]));
  const choiceMap = new Map(
    catalog.choiceSets.map((choiceSet) => [choiceSet.choiceSetId, choiceSet]),
  );
  const variantMap = new Map(catalog.variants.map((variant) => [variant.variantId, variant]));
  const referencedChoiceSets = new Set<ContentChoiceSetId>();
  const referencedVariants = new Set<ContentVariantId>();
  const contextLines = new Set<ContentLineId>(playerContextLineIds(playerContext));
  const coveredLines = new Set<ContentLineId>(contextLines);
  const primaryLines = new Set<ContentLineId>();
  const speakerIds = new Set<ContentSpeakerId>(
    catalog.speakers.map((speaker) => speaker.speakerId),
  );

  for (const phase of manifest.phases) {
    const scene = sceneMap.get(phase.sceneId);
    if (!scene) throw new TypeError(`${phase.phaseId} references an unknown scene`);
    if (phase.page.character !== null && !speakerIds.has(phase.page.character.speakerId)) {
      throw new TypeError(`${phase.phaseId} references an unknown page character`);
    }
    for (const lineId of phase.lineIds) {
      if (!scene.lineIds.includes(lineId)) throw new TypeError(`${lineId} is outside its scene`);
      coveredLines.add(lineId);
      primaryLines.add(lineId);
    }
    for (const choiceSetId of phase.choiceSetIds) {
      const choiceSet = choiceMap.get(choiceSetId);
      if (!choiceSet || choiceSet.sceneId !== phase.sceneId) {
        throw new TypeError(`${choiceSetId} is outside its scene`);
      }
      referencedChoiceSets.add(choiceSetId);
      choiceSet.options
        .flatMap((option) => option.lineIds)
        .forEach((id) => {
          coveredLines.add(id);
          primaryLines.add(id);
        });
    }
    const variantIds = [
      ...phase.variantIds,
      ...phase.variantSelectors.flatMap((selector) =>
        selector.selections.map((selection) => selection.variantId),
      ),
    ];
    for (const variantId of variantIds) {
      const variant = variantMap.get(variantId);
      if (!variant || variant.sceneId !== phase.sceneId) {
        throw new TypeError(`${variantId} is outside its scene`);
      }
      referencedVariants.add(variantId);
      variant.lineIds.forEach((id) => {
        coveredLines.add(id);
        primaryLines.add(id);
      });
    }
  }

  for (const lineId of contextLines) {
    if (primaryLines.has(lineId)) {
      throw new TypeError(
        `${lineId} cannot belong to both player context and primary presentation`,
      );
    }
  }

  validateCoverage(catalog, manifest, referencedChoiceSets, referencedVariants, coveredLines);
}

function validateCoverage(
  catalog: ContentCatalog,
  manifest: ContentPresentationManifest,
  choiceSets: ReadonlySet<ContentChoiceSetId>,
  variants: ReadonlySet<ContentVariantId>,
  lines: ReadonlySet<ContentLineId>,
) {
  const phaseScenes = new Set(manifest.phases.map((phase) => phase.sceneId));
  for (const scene of catalog.scenes) {
    if (!phaseScenes.has(scene.sceneId))
      throw new TypeError(`${scene.sceneId} has no presentation phase`);
  }
  for (const choiceSet of catalog.choiceSets) {
    if (!choiceSets.has(choiceSet.choiceSetId)) {
      throw new TypeError(`${choiceSet.choiceSetId} is not covered by presentation`);
    }
  }
  for (const variant of catalog.variants) {
    if (!variants.has(variant.variantId)) {
      throw new TypeError(`${variant.variantId} is not covered by presentation`);
    }
  }
  for (const line of catalog.lines) {
    if (!lines.has(line.lineId))
      throw new TypeError(`${line.lineId} is not covered by presentation`);
  }
}

export function parseContentPresentation(
  value: unknown,
  catalog: ContentCatalog,
  playerContext: ContentPlayerContext,
): ContentPresentationManifest {
  const object = readObject(value, 'ContentPresentationManifest');
  assertExactKeys(
    object,
    ['schemaVersion', 'freeTextSceneIds', 'phases'],
    'ContentPresentationManifest',
  );
  const version = readInteger(object.schemaVersion, 'ContentPresentationManifest.schemaVersion');
  if (version !== CONTENT_PRESENTATION_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported content presentation schema version: ${version}`);
  }
  const phases = readArray(object.phases, 'ContentPresentationManifest.phases', {
    minLength: 1,
    maxLength: 500,
  }).map(parsePhase);
  if (new Set(phases.map((phase) => phase.phaseId)).size !== phases.length) {
    throw new TypeError('ContentPresentationManifest.phases must not contain duplicate IDs');
  }
  const freeTextSceneIds = readArray(
    object.freeTextSceneIds,
    'ContentPresentationManifest.freeTextSceneIds',
    { maxLength: 100 },
  ).map((sceneId) => stableId.scene(sceneId));
  if (new Set(freeTextSceneIds).size !== freeTextSceneIds.length) {
    throw new TypeError('ContentPresentationManifest.freeTextSceneIds must not contain duplicates');
  }
  const declaredScenes = new Set(catalog.scenes.map((scene) => scene.sceneId));
  if (freeTextSceneIds.some((sceneId) => !declaredScenes.has(sceneId))) {
    throw new TypeError('ContentPresentationManifest.freeTextSceneIds references an unknown scene');
  }
  const manifest = {
    schemaVersion: CONTENT_PRESENTATION_SCHEMA_VERSION,
    freeTextSceneIds,
    phases,
  };
  validatePhaseReferences(manifest, catalog, playerContext);
  return manifest;
}
