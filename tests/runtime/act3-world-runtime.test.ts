import { describe, expect, it } from 'vitest';

import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldState,
  parseWorldSaveEnvelope,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
} from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';
import {
  MemoryWorldSavePort,
  createAct3WorldRuntime,
  projectAct3WorldView,
} from '../../packages/game-runtime/src/index';

function responseFor(
  request: AiWorldEvolutionRequest,
  actionTag = 'world-action.act3.respond-to-player',
  overrides: Record<string, unknown> = {},
): AiWorldEvolutionResponse {
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag);
  const addressedCharacterIds = action?.requiredFollowupCharacterIds ?? [];
  const phase = actionTag === ACT3_ADVANCE_STORY_ACTION ? 'action_result' : 'current_scene';
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag,
    beats:
      action?.presentation === 'stage_direction'
        ? [
            {
              kind: 'stage_direction',
              phase,
              text: '眼前的人依照当前所知作出可观察行动。',
            },
          ]
        : [
            {
              kind: 'dialogue',
              phase,
              speakerId: request.actor.characterId,
              addressedCharacterIds,
              text: '我会依照当前所知回应。',
            },
            {
              kind: 'stage_direction',
              phase,
              text: '他的行动发生在当前地点，没有替任何人越权。',
            },
          ],
    establishedCharacterIds: action?.establishCharacterIds ?? [],
    responseRequiredFromCharacterIds: action?.requiredFollowupCharacterIds ?? [],
    interactionObligationKind: action?.interactionObligationKind ?? null,
    interactionObligationResolution: request.interaction?.obligationId != null ? 'answered' : null,
    timeAdvanceMs: 1_000,
    evidence: request.playerInput
      ? [{ kind: 'considered_expression', summary: '这句话与眼前准备有关' }]
      : [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: '专注于眼前事务',
    destinationLocationId: null,
    completedActionTag:
      request.allowedActions.find((action) => action.actionTag === actionTag)?.completion ===
      'required'
        ? actionTag
        : null,
    progressionAttractorId: null,
    nextDecisionInMs: 5_000,
    ...overrides,
  };
}

describe('Act3WorldRuntime persistence', () => {
  it('upgrades the live-AI v3 content marker after schema migration', async () => {
    const port = new MemoryWorldSavePort();
    const state = createAct3WorldInitialState('world-live-ai-001');
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId: 'slot.world.live-v3-content',
        contentVersion: state.contentVersion,
        createdAtMs: 10,
        updatedAtMs: 10,
        state,
      }),
    );
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ slotId: 'slot.world.live-v3-content', compatible: true }),
    ]);
    const view = await runtime.load('slot.world.live-v3-content');
    expect(view.contentVersion).toBe('world-live-ai-006');
    expect((await port.read(stableId.saveSlot('slot.world.live-v3-content')))!.contentVersion).toBe(
      'world-live-ai-006',
    );
  });

  it('lists a pre-live-AI content save as incompatible and refuses to load it', async () => {
    const port = new MemoryWorldSavePort();
    const state = createAct3WorldInitialState('world-draft-001');
    await port.write(
      parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId: 'slot.world.pre-live-ai',
        contentVersion: state.contentVersion,
        createdAtMs: 10,
        updatedAtMs: 10,
        state,
      }),
    );
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });

    expect(await runtime.listSlots()).toEqual([
      expect.objectContaining({ slotId: 'slot.world.pre-live-ai', compatible: false }),
    ]);
    await expect(runtime.load('slot.world.pre-live-ai')).rejects.toThrow(/incompatible/i);
  });
});

describe('Act3WorldRuntime event persistence', () => {
  it('presents an observation as narration even when a character has authority for it', () => {
    let state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.narrated-action',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      request,
      responseFor(request, 'world-action.act3.observe-situation', {
        beats: [
          { kind: 'stage_direction', phase: 'current_scene', text: '刘备整理礼单。' },
          { kind: 'stage_direction', phase: 'current_scene', text: '行装与马匹逐项备齐。' },
        ],
      }),
    );

    expect(projectAct3WorldView(state).events[0]).toMatchObject({
      actorId: 'liu-bei',
      beats: expect.arrayContaining([
        expect.objectContaining({ lineKind: 'narration', speakerName: null }),
      ]),
    });
  });
});

describe('Act3WorldRuntime action presentation', () => {
  it('gives story movement a narration-only presentation contract', () => {
    let state = createAct3WorldInitialState();
    const preparation = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.prepare-movement',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      preparation,
      responseFor(preparation, 'world-action.act3.continue-current-goal'),
    );

    const travel = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.story-movement',
      'liu-bei',
    );

    expect(travel.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: ACT3_ADVANCE_STORY_ACTION,
        kind: 'act',
        presentation: 'stage_direction',
      }),
    ]);
  });
});

describe('Act3WorldRuntime event persistence', () => {
  it('projects the complete scene presentation contract instead of leaving UI decisions to React', async () => {
    const runtime = createAct3WorldRuntime({
      savePort: new MemoryWorldSavePort(),
      clock: { nowMs: () => 100 },
    });

    const view = await runtime.startNew('slot.world.presentation');

    expect(view.scenePresentation).toEqual({
      actId: 'act3.two-visits',
      actOrdinal: 3,
      sceneId: 'scene.act3.prepare-first-visit',
      chapterLabel: '第三幕 · 两顾空山',
      title: '新野住处',
      progressLabel: '一顾 · 准备',
      observation: '徐庶荐举卧龙后不久，案上礼单与行装尚未收起，门外马匹待备。',
      presentCharacterNames: ['刘备', '关羽', '张飞'],
      objectiveLabel: '确定第一次求访的行装与安排',
      dutyLabel: '核对礼单、行装与马匹，照应刘备出行',
      folio: { left: 2, right: 3 },
      interaction: {
        label: '直接介入',
        prompt:
          '直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。',
        placeholder: '直接说一句话、问一个问题，或写下此刻准备采取的行动。',
        maxLength: 1_000,
        submitLabel: '介入现场',
        continueLabel: '继续剧情',
        continueSummary: '暂不发言，让眼前人物处理下一件事。',
      },
    });
    expect(view.duties).toEqual([
      {
        dutyId: 'duty.act3.retinue-preparation',
        label: '随行准备与亲卫照应',
      },
    ]);
    expect(view.historyEntries).toEqual([]);
  });
});

// The grouped assertions intentionally cross the exact scene boundary under test.
// eslint-disable-next-line max-lines-per-function
describe('Act3WorldRuntime changing scene objectives', () => {
  // eslint-disable-next-line max-lines-per-function
  it('keeps the player in the first-visit aftermath until the return actually happens', () => {
    let state = createAct3WorldInitialState();
    const opening = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.opening',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      opening,
      responseFor(opening, 'world-action.act3.continue-current-goal'),
    );
    const travel = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.travel',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      travel,
      responseFor(travel, ACT3_ADVANCE_STORY_ACTION, {
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '一行人循路前行，草庐已在前方。',
          },
          { kind: 'stage_direction', phase: 'action_result', text: '一行人已经抵达隆中草庐外。' },
        ],
      }),
    );
    const farmerEncounter = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.farmer-encounter',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      farmerEncounter,
      responseFor(farmerEncounter, 'world-action.act3.encounter-longzhong-farmer'),
    );
    const farmerReply = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.farmer-reply',
      'longzhong-farmer',
    );
    state = applyAct3WorldProposal(
      state,
      farmerReply,
      responseFor(farmerReply, 'world-action.act3.respond-to-character'),
    );
    const cottageTravel = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.cottage-travel',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      cottageTravel,
      responseFor(cottageTravel, ACT3_ADVANCE_STORY_ACTION),
    );
    const boyEncounter = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.boy-encounter',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      boyEncounter,
      responseFor(boyEncounter, 'world-action.act3.encounter-cottage-boy'),
    );
    const absence = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.first-absence',
      'cottage-boy',
    );
    state = applyAct3WorldProposal(
      state,
      absence,
      responseFor(absence, 'world-action.act3.confirm-first-visit-absence', {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: absence.actor.characterId,
            addressedCharacterIds: [],
            delivery: '隔着柴门',
            text: '先生今日不在家。',
          },
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '等候许久，柴门内始终无人回应，也无人开门。',
          },
        ],
      }),
    );

    const absenceView = projectAct3WorldView(state);
    expect(absenceView.events.at(-1)?.beats[0]).toMatchObject({
      lineKind: 'dialogue',
      speakerName: '草庐童子',
      speakerDelivery: '隔着柴门',
    });
    expect(absenceView.scenePresentation).toMatchObject({
      progressLabel: '一顾 · 未遇',
      objectiveLabel: '踏上第一次求访的归途',
    });
    expect(absenceView.events.at(-1)?.scenePresentation).toMatchObject({
      title: '草庐外',
      progressLabel: '一顾 · 未遇',
    });

    const returnTrip = buildAct3WorldEvolutionRequest(
      state,
      'request.world.presentation.return-trip',
      'liu-bei',
    );
    state = applyAct3WorldProposal(
      state,
      returnTrip,
      responseFor(returnTrip, ACT3_ADVANCE_STORY_ACTION, {
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '今日求访未遇，一行人离开草庐。',
          },
          {
            kind: 'stage_direction',
            phase: 'action_result',
            text: '刘备带领随行人员已经踏上归途。',
          },
        ],
      }),
    );
    const returnView = projectAct3WorldView(state);
    expect(returnView.scenePresentation).toMatchObject({
      progressLabel: '两顾之间 · 归途',
      objectiveLabel: '辨明迎面而来的布衣士人',
    });
    expect(returnView.events.at(-2)?.scenePresentation.title).toBe('草庐外');
    expect(returnView.events.at(-1)?.scenePresentation).toMatchObject({
      title: '草庐外',
      progressLabel: '一顾 · 未遇',
    });
    expect(returnView.events.at(-1)?.destinationScenePresentation).toMatchObject({
      title: '隆中归途',
      progressLabel: '两顾之间 · 归途',
    });
  });

  it('shows the next player-meaningful objective after Liu Bei has written the letter', () => {
    let state = createAct3WorldInitialState();
    state = parseWorldState({
      ...state,
      facts: {
        ...state.facts,
        'fact.act3.letter-written-by-liu-bei': true,
        'fact.act3.letter-received-by-zhuge-jun': false,
      },
      attractors: state.attractors.map((attractor, index) =>
        index < 2 ? { ...attractor, status: 'satisfied', pressure: 100 } : attractor,
      ),
    });

    expect(projectAct3WorldView(state).scenePresentation.objectiveLabel).toBe('请诸葛均转交书信');
  });
});

describe('Act3WorldRuntime event persistence and restoration', () => {
  it('saves player words before AI, commits the accepted event, and restores exact history', async () => {
    const port = new MemoryWorldSavePort();
    const runtime = createAct3WorldRuntime({
      savePort: port,
      clock: { nowMs: () => 100 },
    });
    const slotId = stableId.saveSlot('slot.world.runtime');
    await runtime.startNew(slotId);
    const submitted = await runtime.submitPlayerInput(
      'command.world.runtime.1',
      '我想先问清路况，再决定礼物如何携带。',
      'request.world.runtime.1',
    );
    expect(submitted.view.events.at(-1)).toMatchObject({
      beats: [expect.objectContaining({ lineKind: 'thought', speakerName: '我' })],
    });
    expect(
      submitted.arbitrationRequest.candidates.map((candidate) => candidate.characterId),
    ).toEqual(['liu-bei', 'guan-yu', 'zhang-fei']);
    expect(JSON.stringify(await port.read(slotId))).toContain('我想先问清路况');

    await runtime.commitArbitration(submitted.arbitrationRequest, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: submitted.arbitrationRequest.requestId,
      basedOnRevision: submitted.arbitrationRequest.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: 'liu-bei', role: 'primary', reason: 'authority_duty' }],
    });
    const reaction = runtime.nextInteractionStep('request.world.runtime.reaction');
    expect(reaction.request?.actor.characterId).toBe('liu-bei');
    await runtime.commitEvolution(reaction.request!, responseFor(reaction.request!));
    const restored = await createAct3WorldRuntime({
      savePort: port,
      clock: { nowMs: () => 200 },
    }).load(slotId);
    expect(restored.events.map((event) => event.beats[0]?.text)).toEqual([
      '我想先问清路况，再决定礼物如何携带。',
      '我会依照当前所知回应。',
    ]);
    expect(restored.events[1]).toMatchObject({
      beats: expect.arrayContaining([
        expect.objectContaining({ lineKind: 'dialogue', speakerName: '刘备' }),
      ]),
    });
    expect(restored.relationships.find((item) => item.characterId === 'liu-bei')).toMatchObject({
      attitude: '愿意听取',
      recentEvidence: [{ summary: '这句话与眼前准备有关' }],
    });
  });
});

describe('Act3WorldRuntime revision and pacing', () => {
  it('resumes an interrupted multi-actor beat without duplicating completed responders', async () => {
    const port = new MemoryWorldSavePort();
    const slotId = stableId.saveSlot('slot.world.interrupted-beat');
    const runtime = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 100 } });
    await runtime.startNew(slotId);
    const submitted = await runtime.submitPlayerInput(
      'command.world.interrupted.1',
      '刘备不过如此。',
      'request.world.interrupted.arbitration',
    );
    await runtime.commitArbitration(submitted.arbitrationRequest, {
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: submitted.arbitrationRequest.requestId,
      basedOnRevision: submitted.arbitrationRequest.worldRevision,
      speechAct: 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [
        { actorId: 'zhang-fei', role: 'interjector', reason: 'protective_reaction' },
        { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
      ],
    });
    const first = runtime.nextInteractionStep('request.world.interrupted.zhang');
    await runtime.commitEvolution(first.request!, responseFor(first.request!));
    await runtime.pauseForAiFailure();

    const restored = createAct3WorldRuntime({ savePort: port, clock: { nowMs: () => 200 } });
    await restored.load(slotId);
    expect(restored.snapshot()).toMatchObject({
      paused: true,
      interactionStage: 'awaiting_reactions',
    });
    await restored.resume();
    const next = restored.nextInteractionStep('request.world.interrupted.liu');
    expect(next.request).toMatchObject({
      turnMode: 'player_reply',
      actor: { characterId: 'liu-bei' },
    });
    expect(
      restored.snapshot().events.filter((event) => event.actorId === 'zhang-fei'),
    ).toHaveLength(1);
  });
});
