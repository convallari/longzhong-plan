import { describe, expect, it } from 'vitest';

import {
  FIRST_VERTICAL_SLICE_CONTENT,
  parseChapterContentBundle,
} from '../../packages/chapter-content/src/index';

function rawBundle(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(FIRST_VERTICAL_SLICE_CONTENT)) as Record<string, unknown>;
}

describe('draft-004 continuous presentation and interaction windows', () => {
  it('keeps the approach on one spread and reserves manual page turns for private counsel', () => {
    const phases = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases;
    expect(
      phases
        .filter((phase) => phase.sceneId === 'scene.act4.third-visit-approach')
        .map((phase) => phase.spreadId),
    ).toEqual(['spread.act4.approach-road']);
    expect(
      phases
        .filter((phase) => phase.sceneId === 'scene.act4.private-counsel')
        .map((phase) => phase.spreadId),
    ).toEqual(['spread.act4.counsel-balance', 'spread.act4.counsel-road']);
  });

  it('keeps the cottage interaction on one visual stage and turns only at major transitions', () => {
    const phases = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases;
    const cottage = phases.filter((phase) =>
      [
        'scene.act4.outer-order',
        'scene.act4.zhangfei-question',
        'scene.act4.gate-duty',
        'scene.act4.gate-incident',
      ].includes(phase.sceneId),
    );
    expect(new Set(cottage.map((phase) => phase.page.continuityId))).toEqual(
      new Set(['continuity.act4.cottage-outside']),
    );
    expect(
      cottage.find((phase) => phase.sceneId === 'scene.act4.outer-order')?.page.transition,
    ).toBe('turn');
    expect(
      cottage
        .filter((phase) => phase.sceneId !== 'scene.act4.outer-order')
        .every((phase) => phase.page.transition === 'stay'),
    ).toBe(true);
  });

  it('declares modes, audible characters, participation, and bounded AI response counts per spread', () => {
    for (const phase of FIRST_VERTICAL_SLICE_CONTENT.presentation.phases) {
      expect(phase.interactionWindow.modes.length).toBeGreaterThan(0);
      expect(phase.interactionWindow.maxAiResponses).toBeLessThanOrEqual(1);
      expect(['optional', 'required']).toContain(phase.interactionWindow.participation);
    }
    const question = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.find(
      (phase) => phase.spreadId === 'spread.act4.zhangfei-question',
    )!;
    expect(question.interactionWindow).toMatchObject({
      modes: ['ask', 'speak', 'continue'],
      audibleSpeakerIds: ['zhang-fei'],
      participation: 'required',
      freeText: true,
      idle: {
        delayMs: 14_000,
        candidateId: 'interaction-candidate.ambient.zhangfei-awaits-answer',
      },
    });
  });
});

describe('draft-004 presentation safety', () => {
  it('keeps private counsel non-interactive while preserving history and page turning', () => {
    const counsel = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.filter(
      (phase) => phase.sceneId === 'scene.act4.private-counsel',
    );
    expect(counsel.every((phase) => phase.interactionWindow.audibleSpeakerIds.length === 0)).toBe(
      true,
    );
    expect(counsel.every((phase) => phase.interactionWindow.freeText === false)).toBe(true);
    expect(counsel.every((phase) => phase.interactionWindow.modes.includes('continue'))).toBe(true);
  });

  it('keeps objectives honest when free text is unavailable', () => {
    const objectiveCopy = FIRST_VERTICAL_SLICE_CONTENT.presentation.phases.map(
      (phase) => phase.page.objective?.summary ?? '',
    );
    expect(objectiveCopy.join('\n')).not.toContain('用自己的话');
  });

  it('unlocks only already-happened history entries', () => {
    const history = FIRST_VERTICAL_SLICE_CONTENT.playerContext.historyEntries;
    expect(history.map((entry) => entry.unlockedByFactId)).toEqual([
      'fact.act4.third-visit-started',
      'fact.act4.no-fire',
      'fact.act4.kongming-awoke-naturally',
      'fact.act4.kongming-agreed-to-serve',
    ]);
    expect(JSON.stringify(history)).not.toContain('博望坡');
  });

  it('rejects windows that reference unavailable candidates, executable idle candidates, or duplicate spread IDs', () => {
    const unavailable = rawBundle();
    const phases = (unavailable.presentation as Record<string, unknown>).phases as Array<
      Record<string, unknown>
    >;
    const interaction = phases[0]!.interactionWindow as Record<string, unknown>;
    interaction.candidateIds = ['interaction-candidate.not-on-page'];
    interaction.suggestedCandidateIds = ['interaction-candidate.not-on-page'];
    expect(() => parseChapterContentBundle(unavailable)).toThrow(/unavailable/);

    const executableIdle = rawBundle();
    const executablePhases = (executableIdle.presentation as Record<string, unknown>)
      .phases as Array<Record<string, unknown>>;
    const questionWindow = executablePhases.find(
      (phase) => phase.spreadId === 'spread.act4.zhangfei-question',
    )?.interactionWindow as Record<string, unknown>;
    questionWindow.idle = {
      ...(questionWindow.idle as object),
      candidateId: 'interaction-candidate.zhangfei.restate-order',
    };
    expect(() => parseChapterContentBundle(executableIdle)).toThrow(/must not be an executable/);

    const duplicate = rawBundle();
    const duplicatePhases = (duplicate.presentation as Record<string, unknown>).phases as Array<
      Record<string, unknown>
    >;
    duplicatePhases[1]!.spreadId = duplicatePhases[0]!.spreadId;
    expect(() => parseChapterContentBundle(duplicate)).toThrow(/duplicate spread IDs/);
  });
});
