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
  ContentInteractionWindow,
  ContentSpeakerId,
  ContentVariantId,
  ContentVariantSelection,
  ContentVariantSelector,
} from './schema';
import {
  CONTENT_MEDIA_ASPECT_RATIOS,
  CONTENT_INTERACTION_MODES,
  CONTENT_INTERACTION_PARTICIPATION,
  CONTENT_INTERACTION_RESUME,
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

function parseInteractionWindow(value: unknown, context: string): ContentInteractionWindow {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'windowId',
      'modes',
      'audibleSpeakerIds',
      'candidateIds',
      'participation',
      'resume',
      'maxAiResponses',
      'freeText',
    ],
    context,
  );
  const windowId = contentId<'ContentInteractionWindowId'>(
    object.windowId,
    `${context}.windowId`,
    'interaction-window.',
  );
  const modes = readArray(object.modes, `${context}.modes`, {
    minLength: 1,
    maxLength: CONTENT_INTERACTION_MODES.length,
  }).map((mode, index) => readEnum(mode, CONTENT_INTERACTION_MODES, `${context}.modes[${index}]`));
  const audibleSpeakerIds = readArray(object.audibleSpeakerIds, `${context}.audibleSpeakerIds`, {
    maxLength: 12,
  }).map((speakerId, index) =>
    parseStableId<'ContentSpeakerId'>(speakerId, `${context}.audibleSpeakerIds[${index}]`),
  );
  const candidateIds = readArray(object.candidateIds, `${context}.candidateIds`, {
    maxLength: 20,
  }).map((candidateId) => stableId.interactionCandidate(candidateId));
  if (new Set(modes).size !== modes.length) {
    throw new TypeError(`${context}.modes must not contain duplicates`);
  }
  if (new Set(audibleSpeakerIds).size !== audibleSpeakerIds.length) {
    throw new TypeError(`${context}.audibleSpeakerIds must not contain duplicates`);
  }
  if (new Set(candidateIds).size !== candidateIds.length) {
    throw new TypeError(`${context}.candidateIds must not contain duplicates`);
  }
  const freeText = readBoolean(object.freeText, `${context}.freeText`);
  if (freeText && audibleSpeakerIds.length === 0) {
    throw new TypeError(`${context}.freeText requires at least one audible speaker`);
  }
  return {
    windowId,
    modes,
    audibleSpeakerIds,
    candidateIds,
    participation: readEnum(
      object.participation,
      CONTENT_INTERACTION_PARTICIPATION,
      `${context}.participation`,
    ),
    resume: readEnum(object.resume, CONTENT_INTERACTION_RESUME, `${context}.resume`),
    maxAiResponses: readInteger(object.maxAiResponses, `${context}.maxAiResponses`, {
      min: 0,
      max: 4,
    }),
    freeText,
  };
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
      'spreadId',
      'sceneId',
      'conditions',
      'lineIds',
      'choiceSetIds',
      'variantIds',
      'variantSelectors',
      'interactionWindow',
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
    spreadId: contentId<'ContentSpreadId'>(object.spreadId, `${context}.spreadId`, 'spread.'),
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
    interactionWindow: parseInteractionWindow(
      object.interactionWindow,
      `${context}.interactionWindow`,
    ),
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

interface ReferenceValidationState {
  readonly sceneMap: ReadonlyMap<string, ContentCatalog['scenes'][number]>;
  readonly choiceMap: ReadonlyMap<string, ContentCatalog['choiceSets'][number]>;
  readonly variantMap: ReadonlyMap<string, ContentCatalog['variants'][number]>;
  readonly referencedChoiceSets: Set<ContentChoiceSetId>;
  readonly referencedVariants: Set<ContentVariantId>;
  readonly coveredLines: Set<ContentLineId>;
  readonly primaryLines: Set<ContentLineId>;
  readonly speakerIds: ReadonlySet<ContentSpeakerId>;
}

function validatePhaseReference(
  phase: ContentPresentationPhase,
  state: ReferenceValidationState,
): void {
  const scene = state.sceneMap.get(phase.sceneId);
  if (!scene) throw new TypeError(`${phase.phaseId} references an unknown scene`);
  if (phase.page.character !== null && !state.speakerIds.has(phase.page.character.speakerId)) {
    throw new TypeError(`${phase.phaseId} references an unknown page character`);
  }
  for (const speakerId of phase.interactionWindow.audibleSpeakerIds) {
    if (!state.speakerIds.has(speakerId)) {
      throw new TypeError(`${phase.interactionWindow.windowId} references an unknown speaker`);
    }
  }
  const phaseOptions = phase.choiceSetIds.flatMap(
    (choiceSetId) => state.choiceMap.get(choiceSetId)?.options ?? [],
  );
  for (const candidateId of phase.interactionWindow.candidateIds) {
    if (!phaseOptions.some((option) => option.candidateId === candidateId)) {
      throw new TypeError(
        `${phase.interactionWindow.windowId} references unavailable ${candidateId}`,
      );
    }
  }
  for (const lineId of phase.lineIds) {
    if (!scene.lineIds.includes(lineId)) throw new TypeError(`${lineId} is outside its scene`);
    state.coveredLines.add(lineId);
    state.primaryLines.add(lineId);
  }
  for (const choiceSetId of phase.choiceSetIds) {
    const choiceSet = state.choiceMap.get(choiceSetId);
    if (!choiceSet || choiceSet.sceneId !== phase.sceneId) {
      throw new TypeError(`${choiceSetId} is outside its scene`);
    }
    state.referencedChoiceSets.add(choiceSetId);
    for (const id of choiceSet.options.flatMap((option) => option.lineIds)) {
      state.coveredLines.add(id);
      state.primaryLines.add(id);
    }
  }
  const variantIds = [
    ...phase.variantIds,
    ...phase.variantSelectors.flatMap((selector) =>
      selector.selections.map((selection) => selection.variantId),
    ),
  ];
  for (const variantId of variantIds) {
    const variant = state.variantMap.get(variantId);
    if (!variant || variant.sceneId !== phase.sceneId) {
      throw new TypeError(`${variantId} is outside its scene`);
    }
    state.referencedVariants.add(variantId);
    for (const id of variant.lineIds) {
      state.coveredLines.add(id);
      state.primaryLines.add(id);
    }
  }
}

function validatePhaseReferences(
  manifest: ContentPresentationManifest,
  catalog: ContentCatalog,
  playerContext: ContentPlayerContext,
) {
  const contextLines = new Set<ContentLineId>(playerContextLineIds(playerContext));
  const state: ReferenceValidationState = {
    sceneMap: new Map(catalog.scenes.map((scene) => [scene.sceneId, scene])),
    choiceMap: new Map(catalog.choiceSets.map((choiceSet) => [choiceSet.choiceSetId, choiceSet])),
    variantMap: new Map(catalog.variants.map((variant) => [variant.variantId, variant])),
    referencedChoiceSets: new Set(),
    referencedVariants: new Set(),
    coveredLines: new Set(contextLines),
    primaryLines: new Set(),
    speakerIds: new Set(catalog.speakers.map((speaker) => speaker.speakerId)),
  };
  manifest.phases.forEach((phase) => validatePhaseReference(phase, state));

  for (const lineId of contextLines) {
    if (state.primaryLines.has(lineId)) {
      throw new TypeError(
        `${lineId} cannot belong to both player context and primary presentation`,
      );
    }
  }

  validateCoverage(
    catalog,
    manifest,
    state.referencedChoiceSets,
    state.referencedVariants,
    state.coveredLines,
  );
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
  assertExactKeys(object, ['schemaVersion', 'phases'], 'ContentPresentationManifest');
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
  if (new Set(phases.map((phase) => phase.spreadId)).size !== phases.length) {
    throw new TypeError('ContentPresentationManifest.phases must not contain duplicate spread IDs');
  }
  if (new Set(phases.map((phase) => phase.interactionWindow.windowId)).size !== phases.length) {
    throw new TypeError('ContentPresentationManifest.phases must not contain duplicate window IDs');
  }
  const manifest = {
    schemaVersion: CONTENT_PRESENTATION_SCHEMA_VERSION,
    phases,
  };
  validatePhaseReferences(manifest, catalog, playerContext);
  return manifest;
}
