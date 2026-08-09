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

function recapLineIds(): string[] {
  const recap = FIRST_VERTICAL_SLICE_CONTENT.playerContext.recap;
  return [
    ...recap.leadingLineIds,
    ...recap.selectors.flatMap((selector) => [
      ...selector.absentLineIds,
      ...selector.selections.flatMap((selection) => selection.lineIds),
    ]),
    ...recap.trailingLineIds,
  ];
}

describe('draft-003 presentation manifest', () => {
  it('declares one deterministic presentation phase for each of the six scenes', () => {
    const phases = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases;

    expect(phases.map((phase) => [phase.phaseId, phase.sceneId])).toEqual([
      ['presentation-phase.act4.third-visit-approach', 'scene.act4.third-visit-approach'],
      ['presentation-phase.act4.gate-watch', 'scene.act4.gate-watch'],
      ['presentation-phase.act4.gate-duty', 'scene.act4.gate-duty'],
      ['presentation-phase.act4.kongming-awakens', 'scene.act4.kongming-awakens'],
      ['presentation-phase.act4.private-counsel', 'scene.act4.private-counsel'],
      ['presentation-phase.act4.departure-echo', 'scene.act4.departure-echo'],
    ]);
    expect(FIRST_VERTICAL_SLICE_CONTENT.presentation.freeTextSceneIds).toEqual([
      'scene.act4.gate-watch',
    ]);
    expect(
      phases.every(
        (phase) =>
          phase.lineIds.length + phase.variantIds.length > 0 || phase.choiceSetIds.length > 0,
      ),
    ).toBe(true);
  });

  it('selects exactly one required departure echo from confirmed Zhang Fei evaluation', () => {
    const departure = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.find(
      (phase) => phase.sceneId === 'scene.act4.departure-echo',
    );
    if (!departure) throw new Error('Missing departure presentation phase');

    expect(departure.variantSelectors).toEqual([
      {
        factId: 'fact.act4.zhangfei-evaluation',
        source: 'confirmed_fact',
        required: true,
        selections: [
          {
            value: 'evaluation-level.zhangfei.reliable',
            variantId: 'variant.act4.departure.reliable',
          },
          {
            value: 'evaluation-level.zhangfei.steady',
            variantId: 'variant.act4.departure.steady',
          },
          {
            value: 'evaluation-level.zhangfei.repairing',
            variantId: 'variant.act4.departure.repairing',
          },
        ],
      },
    ]);
  });
});

describe('presentation and player-context validation', () => {
  it('rejects an unknown field and a cross-scene choice set reference', () => {
    const unknownField = rawBundle();
    (unknownField.presentation as RawObject).surprise = true;
    expect(() => parseChapterContentBundle(unknownField)).toThrow(/unknown fields/);

    const crossScene = rawBundle();
    const presentation = crossScene.presentation as RawObject;
    const phase = objectArray(presentation, 'phases')[0]!;
    phase.choiceSetIds = ['choice-set.act4.gate.duty'];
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
    crossSceneRecap.trailingLineIds = ['line.act4.gate.narration.001'];
    expect(() => parseChapterContentBundle(crossSceneLine)).toThrow(/outside its recap scene/);

    const duplicatedChannel = rawBundle();
    const duplicatedPresentation = duplicatedChannel.presentation as RawObject;
    const approach = objectArray(duplicatedPresentation, 'phases').find(
      (phase) => phase.sceneId === 'scene.act4.third-visit-approach',
    )!;
    (approach.lineIds as string[]).push('line.act4.context.leading');
    expect(() => parseChapterContentBundle(duplicatedChannel)).toThrow(
      /both player context and primary presentation/,
    );
  });

  it('keeps private counsel in narrative presentation and out of player knowledge recap', () => {
    const counsel = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.find(
      (phase) => phase.sceneId === 'scene.act4.private-counsel',
    );
    if (!counsel) throw new Error('Missing private counsel presentation phase');

    expect(counsel.lineIds).toContain('line.act4.counsel.system.001');
    expect(recapLineIds().some((lineId) => lineId.startsWith('line.act4.counsel.'))).toBe(false);
    expect(
      FIRST_VERTICAL_SLICE_CONTENT.playerContext.recap.selectors.map((selector) => [
        selector.factId,
        selector.source,
      ]),
    ).toEqual([
      ['fact.act4.confirmed-zhangfei-intent', 'player_knowledge'],
      ['fact.act4.gate-duty-action', 'player_knowledge'],
    ]);

    const lines = new Map<string, string>(
      FIRST_VERTICAL_SLICE_CONTENT.lines.map((line) => [line.lineId, line.text]),
    );
    expect(lines.get('line.act4.counsel.system.001')).toContain('你的角色不知道完整私谈');
    expect(lines.get('line.act4.context.trailing')).toContain('不会自动成为你的角色知识');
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
