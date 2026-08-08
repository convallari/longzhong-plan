import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  FIRST_VERTICAL_SLICE_CONTENT,
  parseChapterContentBundle,
} from '../../packages/chapter-content/src/index';

type RawObject = Record<string, unknown>;

function rawBundle(): RawObject {
  return structuredClone(FIRST_VERTICAL_SLICE_CONTENT) as unknown as RawObject;
}

function objectArray(object: RawObject, key: string): RawObject[] {
  return object[key] as RawObject[];
}

function stringArray(object: RawObject, key: string): string[] {
  return object[key] as string[];
}

function findById(items: RawObject[], key: string, id: string): RawObject {
  const found = items.find((item) => item[key] === id);
  if (!found) throw new Error(`Missing test fixture ${id}`);
  return found;
}

function documentedIds(prefix: 'line' | 'action'): string[] {
  const document = readFileSync(
    join(process.cwd(), 'docs/design/FIRST_VERTICAL_SLICE_SCRIPT_V0_1.md'),
    'utf8',
  );
  return [...new Set(document.match(new RegExp(`${prefix}\\.[a-z0-9._-]+`, 'g')) ?? [])].sort();
}

describe('first vertical slice content bundle', () => {
  it('loads the concrete ten-scene draft with stable display-to-action bindings', () => {
    const content = FIRST_VERTICAL_SLICE_CONTENT;
    const actionIds = content.choiceSets.flatMap((set) =>
      set.options.map((option) => option.actionId),
    );

    expect(content.schemaVersion).toBe(2);
    expect(content.contentVersion).toBe('longzhong.slice-001.draft-002');
    expect(content.scenes).toHaveLength(10);
    expect(content.lines).toHaveLength(119);
    expect(content.choiceSets).toHaveLength(14);
    expect(content.variants).toHaveLength(21);
    expect(actionIds).toHaveLength(29);
    expect(new Set(actionIds)).toHaveLength(29);
    expect(content.presentation.schemaVersion).toBe(1);
    expect(content.scenes.at(-1)?.sceneId).toBe('scene.act4.newye-handover');
  });

  it('keeps the script document and loadable line/action IDs synchronized', () => {
    const contentLineIds = FIRST_VERTICAL_SLICE_CONTENT.lines.map((line) => line.lineId).sort();
    const contentActionIds = FIRST_VERTICAL_SLICE_CONTENT.choiceSets
      .flatMap((set) => set.options.map((option) => option.actionId))
      .sort();

    expect(contentLineIds).toEqual(documentedIds('line'));
    expect(contentActionIds).toEqual(documentedIds('action'));
  });

  it('uses only the anonymous alias before the identity reveal', () => {
    const anonymousScene = FIRST_VERTICAL_SLICE_CONTENT.scenes.find(
      (scene) => scene.sceneId === 'scene.act3.unnamed-cultivator',
    );
    const anonymousLineIds = new Set(anonymousScene?.lineIds ?? []);
    const anonymousLines = FIRST_VERTICAL_SLICE_CONTENT.lines.filter((line) =>
      anonymousLineIds.has(line.lineId),
    );

    expect(anonymousLines.some((line) => line.speakerId === 'alias.mountain-guest')).toBe(true);
    expect(anonymousLines.every((line) => line.speakerId !== 'zhuge-liang')).toBe(true);
  });
});

describe('chapter content strict parsing', () => {
  it('rejects unknown top-level fields and unsupported schema versions', () => {
    expect(() => parseChapterContentBundle({ ...rawBundle(), surprise: true })).toThrow(
      /unknown fields/,
    );
    expect(() => parseChapterContentBundle({ ...rawBundle(), schemaVersion: 3 })).toThrow(
      /Unsupported chapter content schema version/,
    );
  });

  it('rejects malformed line IDs, speaker rules, and unknown speakers', () => {
    const badPrefix = rawBundle();
    objectArray(badPrefix, 'lines')[0]!.lineId = 'text.act3.bad';
    expect(() => parseChapterContentBundle(badPrefix)).toThrow(/must start with 'line\.'/);

    const missingDialogueSpeaker = rawBundle();
    const dialogue = objectArray(missingDialogueSpeaker, 'lines').find(
      (line) => line.kind === 'dialogue',
    )!;
    dialogue.speakerId = null;
    expect(() => parseChapterContentBundle(missingDialogueSpeaker)).toThrow(/is required/);

    const unknownSpeaker = rawBundle();
    const spoken = objectArray(unknownSpeaker, 'lines').find((line) => line.kind === 'dialogue')!;
    spoken.speakerId = 'missing-speaker';
    expect(() => parseChapterContentBundle(unknownSpeaker)).toThrow(/unknown speaker/);
  });

  it('rejects narration with a speaker and duplicate declared IDs', () => {
    const narratedBySomeone = rawBundle();
    const narration = objectArray(narratedBySomeone, 'lines').find(
      (line) => line.kind === 'narration',
    )!;
    narration.speakerId = 'liu-bei';
    expect(() => parseChapterContentBundle(narratedBySomeone)).toThrow(/must be null/);

    const duplicateSpeaker = rawBundle();
    const speakers = objectArray(duplicateSpeaker, 'speakers');
    speakers.push(structuredClone(speakers[0]!));
    expect(() => parseChapterContentBundle(duplicateSpeaker)).toThrow(/duplicate IDs/);
  });

  it('rejects a missing entry scene and an unknown scene line', () => {
    const missingEntry = rawBundle();
    missingEntry.entrySceneId = 'scene.missing';
    expect(() => parseChapterContentBundle(missingEntry)).toThrow(/entrySceneId/);

    const unknownLine = rawBundle();
    const firstScene = objectArray(unknownLine, 'scenes')[0]!;
    stringArray(firstScene, 'lineIds').push('line.missing');
    expect(() => parseChapterContentBundle(unknownLine)).toThrow(/references unknown/);
  });

  it('requires every line to belong to exactly one scene', () => {
    const orphan = rawBundle();
    const firstScene = objectArray(orphan, 'scenes')[0]!;
    stringArray(firstScene, 'lineIds').shift();
    expect(() => parseChapterContentBundle(orphan)).toThrow(/exactly one scene as a line/);

    const duplicatedOwnership = rawBundle();
    const scenes = objectArray(duplicatedOwnership, 'scenes');
    stringArray(scenes[1]!, 'lineIds').push(stringArray(scenes[0]!, 'lineIds')[0]!);
    expect(() => parseChapterContentBundle(duplicatedOwnership)).toThrow(
      /exactly one scene as a line/,
    );
  });
});

describe('choice and variant ownership', () => {
  it('requires action choices to use null and typed choices to use matching selection IDs', () => {
    const actionWithSelection = rawBundle();
    const choiceSets = objectArray(actionWithSelection, 'choiceSets');
    const action = objectArray(choiceSets[0]!, 'options')[0]!;
    action.selectionId = 'intent.not-allowed';
    expect(() => parseChapterContentBundle(actionWithSelection)).toThrow(/must be null/);

    const wrongTypedSelection = rawBundle();
    const materialSet = objectArray(wrongTypedSelection, 'choiceSets')[1]!;
    const material = objectArray(materialSet, 'options')[0]!;
    material.selectionId = 'intent.wrong-prefix';
    expect(() => parseChapterContentBundle(wrongTypedSelection)).toThrow(
      /must start with 'material\.'/,
    );
  });

  it('rejects globally duplicated action IDs', () => {
    const bundle = rawBundle();
    const sets = objectArray(bundle, 'choiceSets');
    const firstAction = objectArray(sets[0]!, 'options')[0]!.actionId;
    objectArray(sets[1]!, 'options')[0]!.actionId = firstAction;
    expect(() => parseChapterContentBundle(bundle)).toThrow(/globally unique/);
  });

  it('requires each choice set to be owned by exactly one matching scene', () => {
    const orphan = rawBundle();
    const firstScene = objectArray(orphan, 'scenes')[0]!;
    stringArray(firstScene, 'choiceSetIds').shift();
    expect(() => parseChapterContentBundle(orphan)).toThrow(/exactly one scene as a choice set/);

    const mismatched = rawBundle();
    const secondScene = objectArray(mismatched, 'scenes')[1]!;
    stringArray(secondScene, 'choiceSetIds').push('choice-set.act3.delivery.boundary');
    expect(() => parseChapterContentBundle(mismatched)).toThrow(/invalid choice set/);
  });

  it('keeps option lines inside the owning scene', () => {
    const bundle = rawBundle();
    const set = objectArray(bundle, 'choiceSets')[0]!;
    const option = objectArray(set, 'options')[0]!;
    stringArray(option, 'lineIds')[0] = 'line.act4.courtyard.player.direct';
    expect(() => parseChapterContentBundle(bundle)).toThrow(/outside its owning scene/);
  });

  it('requires each variant to be owned by exactly one matching scene', () => {
    const orphan = rawBundle();
    const anonymousScene = findById(
      objectArray(orphan, 'scenes'),
      'sceneId',
      'scene.act3.unnamed-cultivator',
    );
    stringArray(anonymousScene, 'variantIds').shift();
    expect(() => parseChapterContentBundle(orphan)).toThrow(/exactly one scene as a variant/);

    const outside = rawBundle();
    const variant = objectArray(outside, 'variants')[0]!;
    stringArray(variant, 'lineIds')[0] = 'line.act4.reveal.zhuge.f0';
    expect(() => parseChapterContentBundle(outside)).toThrow(/outside its owning scene/);
  });
});
