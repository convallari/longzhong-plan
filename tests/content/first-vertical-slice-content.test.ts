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

function playerContextLineIds(): Set<string> {
  const recap = FIRST_VERTICAL_SLICE_CONTENT.playerContext.recap;
  return new Set([
    ...recap.leadingLineIds,
    ...recap.selectors.flatMap((selector) => [
      ...selector.absentLineIds,
      ...selector.selections.flatMap((selection) => selection.lineIds),
    ]),
    ...recap.trailingLineIds,
  ]);
}

function stableIds(value: unknown): string[] {
  if (typeof value === 'string') {
    return /^(?:act|action|alias|choice-set|duty|evaluation-level|fact|intent|line|presentation-phase|role|scene|variant)\./.test(
      value,
    )
      ? [value]
      : [];
  }
  if (Array.isArray(value)) return value.flatMap(stableIds);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(stableIds);
  }
  return [];
}

describe('draft-003 third-visit content bundle', () => {
  it('loads the concrete six-scene draft with stable display-to-action bindings', () => {
    const content = FIRST_VERTICAL_SLICE_CONTENT;
    const actionIds = content.choiceSets.flatMap((set) =>
      set.options.map((option) => option.actionId),
    );

    expect(content.schemaVersion).toBe(2);
    expect(content.contentVersion).toBe('draft-003');
    expect(content.entrySceneId).toBe('scene.act4.third-visit-approach');
    expect(content.scenes.map((scene) => scene.sceneId)).toEqual([
      'scene.act4.third-visit-approach',
      'scene.act4.gate-watch',
      'scene.act4.gate-duty',
      'scene.act4.kongming-awakens',
      'scene.act4.private-counsel',
      'scene.act4.departure-echo',
    ]);
    expect(content.lines).toHaveLength(57);
    expect(content.choiceSets).toHaveLength(5);
    expect(content.variants).toHaveLength(3);
    expect(actionIds).toHaveLength(10);
    expect(new Set(actionIds)).toHaveLength(10);
    expect(content.presentation.schemaVersion).toBe(2);
    expect(content.presentation.phases.map((phase) => phase.page.template)).toEqual([
      'opening',
      'dialogue',
      'narrative',
      'narrative',
      'narrative',
      'report',
    ]);
  });

  it('keeps scripted line/action IDs synchronized while reserving recap lines for player context', () => {
    const contextIds = playerContextLineIds();
    const scriptedLineIds = FIRST_VERTICAL_SLICE_CONTENT.lines
      .map((line) => line.lineId)
      .filter((lineId) => !contextIds.has(lineId))
      .sort();
    const contentActionIds = FIRST_VERTICAL_SLICE_CONTENT.choiceSets
      .flatMap((set) => set.options.map((option) => option.actionId))
      .sort();

    expect(scriptedLineIds).toEqual(documentedIds('line'));
    expect(contentActionIds).toEqual(documentedIds('action'));
    expect([...contextIds].every((lineId) => lineId.startsWith('line.act4.context.'))).toBe(true);
  });
});

describe('draft-003 Zhang Fei interaction contract', () => {
  it('declares the four confirmed Zhang Fei intents without treating AI text as an action', () => {
    const choiceSet = FIRST_VERTICAL_SLICE_CONTENT.choiceSets.find(
      (set) => set.choiceSetId === 'choice-set.act4.zhangfei.intent',
    );
    if (!choiceSet) throw new Error('Missing Zhang Fei intent choice set');

    expect(choiceSet.options.map((option) => [option.actionId, option.selectionId])).toEqual([
      ['action.act4.zhangfei.confirm-order', 'intent.zhangfei.restate-lord-order'],
      ['action.act4.zhangfei.confirm-guard-duty', 'intent.zhangfei.redirect-to-guard-duty'],
      ['action.act4.zhangfei.confirm-reserve-judgment', 'intent.zhangfei.reserve-judgment'],
      ['action.act4.zhangfei.confirm-echo-impatience', 'intent.zhangfei.echo-impatience'],
    ]);
    expect(choiceSet.options.every((option) => option.kind === 'intent')).toBe(true);
    expect(choiceSet.options.every((option) => option.lineIds.length === 2)).toBe(true);
  });

  it('declares three equally valid gate duties as action choices', () => {
    const choiceSet = FIRST_VERTICAL_SLICE_CONTENT.choiceSets.find(
      (set) => set.choiceSetId === 'choice-set.act4.gate.duty',
    );
    if (!choiceSet) throw new Error('Missing gate duty choice set');

    expect(choiceSet.options.map((option) => option.actionId)).toEqual([
      'action.act4.gate.keep-followers-quiet',
      'action.act4.gate.check-horses-and-perimeter',
      'action.act4.gate.hold-position',
    ]);
    expect(choiceSet.options.every((option) => option.kind === 'action')).toBe(true);
    expect(choiceSet.options.every((option) => option.selectionId === null)).toBe(true);
  });

  it('retains none of the superseded delivery, anonymous-meeting, or courtyard IDs', () => {
    const ids = stableIds(FIRST_VERTICAL_SLICE_CONTENT);
    const forbiddenFragments = [
      '.act3.',
      'act.longzhong.second-visit',
      'authorized-delivery',
      'delivery-preparation',
      'unnamed-cultivator',
      'return-report',
      'slice-checkpoint',
      'courtyard',
      'identity-reveal',
      'slice-reward',
      'newye-handover',
      'sealed-scroll',
      'mountain-guest',
    ];

    expect(ids.length).toBeGreaterThan(0);
    for (const fragment of forbiddenFragments) {
      expect(
        ids.some((id) => id.includes(fragment)),
        fragment,
      ).toBe(false);
    }
  });

  it('keeps Guan Yu restraint, no fire, natural waking, and recruitment fixed in content', () => {
    const lines = new Map<string, string>(
      FIRST_VERTICAL_SLICE_CONTENT.lines.map((line) => [line.lineId, line.text]),
    );

    expect(lines.get('line.act4.gate.narration.002')).toContain('关羽再三劝住');
    expect(lines.get('line.act4.gate.narration.002')).toContain('草庐没有起火');
    expect(lines.get('line.act4.awakens.system.001')).toContain('孔明自然醒来');
    expect(lines.get('line.act4.counsel.narration.003')).toContain(
      '门外的临时应答没有取代这场决定',
    );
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
    objectArray(badPrefix, 'lines')[0]!.lineId = 'text.act4.bad';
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
  it('requires action choices to use null and intent choices to use intent IDs', () => {
    const actionWithSelection = rawBundle();
    const choiceSets = objectArray(actionWithSelection, 'choiceSets');
    const approachAction = objectArray(choiceSets[0]!, 'options')[0]!;
    approachAction.selectionId = 'intent.not-allowed';
    expect(() => parseChapterContentBundle(actionWithSelection)).toThrow(/must be null/);

    const wrongIntentSelection = rawBundle();
    const intentSet = findById(
      objectArray(wrongIntentSelection, 'choiceSets'),
      'choiceSetId',
      'choice-set.act4.zhangfei.intent',
    );
    const intent = objectArray(intentSet, 'options')[0]!;
    intent.selectionId = 'material.wrong-prefix';
    expect(() => parseChapterContentBundle(wrongIntentSelection)).toThrow(
      /must start with 'intent\.'/,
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
    stringArray(secondScene, 'choiceSetIds').push('choice-set.act4.gate.duty');
    expect(() => parseChapterContentBundle(mismatched)).toThrow(/invalid choice set/);
  });

  it('keeps option lines inside the owning scene', () => {
    const bundle = rawBundle();
    const approachSet = objectArray(bundle, 'choiceSets')[0]!;
    const option = objectArray(approachSet, 'options')[0]!;
    stringArray(option, 'lineIds')[0] = 'line.act4.gate.player.order';
    expect(() => parseChapterContentBundle(bundle)).toThrow(/outside its owning scene/);
  });

  it('requires each variant to be owned by exactly one matching scene', () => {
    const orphan = rawBundle();
    const departureScene = findById(
      objectArray(orphan, 'scenes'),
      'sceneId',
      'scene.act4.departure-echo',
    );
    stringArray(departureScene, 'variantIds').shift();
    expect(() => parseChapterContentBundle(orphan)).toThrow(/exactly one scene as a variant/);

    const outside = rawBundle();
    const variant = objectArray(outside, 'variants')[0]!;
    stringArray(variant, 'lineIds')[0] = 'line.act4.gate.zhang-fei.001';
    expect(() => parseChapterContentBundle(outside)).toThrow(/outside its owning scene/);
  });
});
