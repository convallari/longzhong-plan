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

describe('first-slice presentation manifest', () => {
  it('declares at least one deterministic presentation phase for every scene', () => {
    const phases = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases;
    const coveredScenes = new Set(phases.map((phase) => phase.sceneId));

    expect(coveredScenes).toEqual(
      new Set(FIRST_VERTICAL_SLICE_CONTENT.scenes.map((scene) => scene.sceneId)),
    );
    expect(
      phases.every(
        (phase) =>
          phase.lineIds.length + phase.variantIds.length > 0 || phase.choiceSetIds.length > 0,
      ),
    ).toBe(true);
  });

  it('rejects an unknown field and a cross-scene choice set reference', () => {
    const unknownField = rawBundle();
    (unknownField.presentation as RawObject).surprise = true;
    expect(() => parseChapterContentBundle(unknownField)).toThrow(/unknown fields/);

    const crossScene = rawBundle();
    const presentation = crossScene.presentation as RawObject;
    const phase = objectArray(presentation, 'phases')[0]!;
    phase.choiceSetIds = ['choice-set.act4.courtyard.action'];
    expect(() => parseChapterContentBundle(crossScene)).toThrow(/outside its scene/);
  });

  it('strictly validates player-safe role, duty, and recap declarations', () => {
    const unknownField = rawBundle();
    (unknownField.playerContext as RawObject).hiddenFact = true;
    expect(() => parseChapterContentBundle(unknownField)).toThrow(/unknown fields/);

    const unknownLine = rawBundle();
    const recap = (unknownLine.playerContext as RawObject).recap as RawObject;
    recap.trailingLineIds = ['line.unknown-player-recap'];
    expect(() => parseChapterContentBundle(unknownLine)).toThrow(/references unknown/);

    const crossSceneLine = rawBundle();
    const crossSceneRecap = (crossSceneLine.playerContext as RawObject).recap as RawObject;
    crossSceneRecap.trailingLineIds = ['line.act4.reveal.zhuge.f3'];
    expect(() => parseChapterContentBundle(crossSceneLine)).toThrow(/outside its recap scene/);

    const duplicatedChannel = rawBundle();
    const duplicatedPresentation = duplicatedChannel.presentation as RawObject;
    const checkpoint = objectArray(duplicatedPresentation, 'phases').find(
      (phase) => phase.sceneId === 'scene.act3.slice-checkpoint',
    )!;
    (checkpoint.lineIds as string[]).push('line.act3.checkpoint.recap.duty');
    expect(() => parseChapterContentBundle(duplicatedChannel)).toThrow(
      /both player context and primary presentation/,
    );
  });

  it('rejects an uncovered scene line and duplicate phase IDs', () => {
    const uncovered = rawBundle();
    const presentation = uncovered.presentation as RawObject;
    const firstPhase = objectArray(presentation, 'phases')[0]!;
    (firstPhase.lineIds as string[]).shift();
    expect(() => parseChapterContentBundle(uncovered)).toThrow(/not covered by presentation/);

    const duplicate = rawBundle();
    const duplicatePresentation = duplicate.presentation as RawObject;
    const phases = objectArray(duplicatePresentation, 'phases');
    phases[1]!.phaseId = phases[0]!.phaseId;
    expect(() => parseChapterContentBundle(duplicate)).toThrow(/duplicate IDs/);
  });
});
