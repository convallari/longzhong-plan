import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  parseWorldState,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  act3StoryProgressionDestination,
  createAct3WorldInitialState,
  advanceWorldToNextOpportunity,
  advanceWorldClock,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  nextAct3WorldOpportunity,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

let requestSequence = 0;

const LOCATION_TEXT: Readonly<Record<string, string>> = {
  'location.act3.xinye-residence': '新野住处',
  'location.act3.longzhong-road': '隆中山道',
  'location.act3.longzhong-foothill': '卧龙岗下',
  'location.act3.cottage-exterior': '草庐外',
  'location.act3.longzhong-village': '隆中村舍',
  'location.act3.return-road': '归途',
};

const HARD_ACTION_TEXT: Readonly<Record<string, string>> = {
  'world-action.act3.confirm-first-visit-absence': '柴门内无人应答，确认先生此刻不在。',
  'world-action.act3.confirm-second-visit-absence': '诸葛均说明家兄外出未归。',
  'world-action.act3.liu-bei-write-letter': '刘备亲自提笔写下求贤书信。',
  'world-action.act3.zhuge-jun-receive-letter': '诸葛均当面接过书信，答应转交。',
  'world-action.act3.decide-third-visit': '刘备决定改日第三次再访。',
};

function applyAction(
  state: WorldState,
  actorId: string,
  actionTag: string,
  destinationLocationId: string | null = null,
  timeAdvanceMs = 0,
): WorldState {
  const request = buildAct3WorldEvolutionRequest(
    state,
    `request.world.sequence.${++requestSequence}`,
    actorId,
  );
  expect(request.allowedActions.map((action) => action.actionTag)).toContain(actionTag);
  const actor = state.characterStates.find((character) => character.characterId === actorId)!;
  const storyDestination =
    actionTag === ACT3_ADVANCE_STORY_ACTION ? act3StoryProgressionDestination(state, actor) : null;
  const describedDestination = destinationLocationId ?? storyDestination;
  return applyAct3WorldProposal(
    state,
    request,
    parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag,
      publicText:
        HARD_ACTION_TEXT[actionTag] ??
        `第${state.revision + 1}次现场推进：${actionTag}${describedDestination === null ? '' : `，抵达${LOCATION_TEXT[describedDestination] ?? describedDestination}`}`,
      observableAction: '人物只在当前可达地点内完成了这项行动。',
      addressedCharacterIds: [],
      timeAdvanceMs,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '保持当前判断',
      destinationLocationId,
      nextDecisionInMs: 5_000,
    }),
  );
}

describe('world simulation clock', () => {
  it('does not let every due companion take an unsolicited autonomous turn', () => {
    let state = advanceWorldClock(createAct3WorldInitialState(), 3_000);
    state = applyAction(state, 'liu-bei', 'world-action.act3.observe-situation');
    state = advanceWorldClock(state, 32_000);

    expect(nextAct3WorldOpportunity(state)).toBeNull();
  });
});

describe('world player event reducer', () => {
  it('records exact player words before asking an in-world actor to respond', () => {
    const state = createAct3WorldInitialState();
    const next = recordPlayerWorldInput(
      state,
      'command.world.player.1',
      '我先核对礼物与道路，不必急着赶路。',
    );
    expect(next.revision).toBe(1);
    expect(next.eventLog.at(-1)).toMatchObject({
      kind: 'player_utterance',
      publicText: '我先核对礼物与道路，不必急着赶路。',
    });
    expect(next.sceneId).toBe(state.sceneId);
  });

  it('routes an explicit address to Zhang Fei instead of the default scene lead', () => {
    const initial = createAct3WorldInitialState();
    const pressured = parseWorldState({
      ...initial,
      attractors: initial.attractors.map((attractor, index) =>
        index === 0 ? { ...attractor, status: 'bridging', pressure: 100 } : attractor,
      ),
    });
    const state = recordPlayerWorldInput(
      pressured,
      'command.world.player.address-zhang',
      '张将军，我想先问你为何觉得这趟求访不值。',
    );

    expect(nextAct3WorldOpportunity(state)).toMatchObject({
      actorId: 'zhang-fei',
      reason: 'player_input',
    });
  });

  it('keeps a short follow-up with the NPC who just spoke to the player', () => {
    const afterZhang = applyAction(
      createAct3WorldInitialState(),
      'zhang-fei',
      'world-action.act3.observe-situation',
    );
    const state = recordPlayerWorldInput(
      afterZhang,
      'command.world.player.follow-up-zhang',
      '哈哈',
    );

    expect(nextAct3WorldOpportunity(state)).toMatchObject({
      actorId: 'zhang-fei',
      reason: 'player_input',
    });
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.player.follow-up-attribution',
      'zhang-fei',
      '哈哈',
    );
    expect(request.constraints).toContain(
      '玩家原话的说话者始终是玩家，不得把玩家的话、笑或行动归给刘备或其他人。',
    );
    expect(JSON.stringify(request.constraints)).not.toMatch(/两次拜访|亲笔写信|诸葛均接收/u);
  });
});

describe('world AI proposal reducer', () => {
  it('calculates trust locally and keeps belief evidence separate from trust', () => {
    const withPlayer = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.player.2',
      '我先把礼物和车马核对清楚。',
    );
    const request = buildAct3WorldEvolutionRequest(
      withPlayer,
      'request.world.response.1',
      'liu-bei',
      '我先把礼物和车马核对清楚。',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: withPlayer.revision,
      actionTag: 'world-action.act3.respond-to-player',
      publicText: '礼数不在贵重，在于是否真知道为何而来。你先核对，缺什么便直报。',
      observableAction: '刘备把礼单递给你，并没有催促启程。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [{ kind: 'considered_expression', summary: '先核对再行动，符合当前职责' }],
      beliefUpdates: [
        {
          beliefId: 'belief.liu-bei.player-values-preparation',
          proposition: '这名亲卫重视准备而非催促',
          confidence: 60,
          evidenceKind: 'supports',
        },
      ],
      goalUpdate: null,
      emotionalState: '郑重而稍感安心',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
    const next = applyAct3WorldProposal(withPlayer, request, response);
    const liuBei = next.characterStates.find((character) => character.characterId === 'liu-bei')!;
    expect(liuBei.trustToPlayer).toBe(56);
    expect(liuBei.trustEvidence.at(-1)).toMatchObject({ delta: 1, resultingTrust: 56 });
    expect(liuBei.beliefs.at(-1)?.confidence).toBe(60);
    expect(next.eventLog).toHaveLength(2);
    expect(next.simulationTimeMs).toBe(2_000);
    expect(liuBei.nextDecisionAtMs).toBe(45_000);
  });
});

function completeThirdActHistory(): WorldState {
  let state = advanceWorldClock(createAct3WorldInitialState(), 60_000);
  state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
  state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION, null, 120_000);
  state = applyAction(state, 'liu-bei', 'world-action.act3.confirm-first-visit-absence');

  state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION, null, 360_000);
  expect(
    buildAct3WorldEvolutionRequest(
      state,
      'request.world.no-fake-second',
      'liu-bei',
    ).allowedActions.map((action) => action.actionTag),
  ).not.toContain('world-action.act3.confirm-second-visit-absence');

  state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION, null, 360_000);
  state = applyAction(
    state,
    'zhuge-jun',
    'world-action.act3.confirm-second-visit-absence',
    null,
    300_000,
  );
  state = advanceWorldClock(state, 300_000);
  state = applyAction(state, 'liu-bei', 'world-action.act3.liu-bei-write-letter', null, 300_000);
  state = applyAction(state, 'zhuge-jun', 'world-action.act3.zhuge-jun-receive-letter');
  state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
  state = advanceWorldClock(state, 120_000);
  return applyAction(state, 'liu-bei', 'world-action.act3.decide-third-visit', null, 120_000);
}

describe('third-act history invariants', () => {
  it('does not satisfy the first absence when Liu Bei has only asked at the door', () => {
    let state = advanceWorldClock(createAct3WorldInitialState(), 60_000);
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.first-absence-not-yet-observed',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.confirm-first-visit-absence',
      publicText: '请问，诸葛先生在家吗？',
      observableAction: '刘备轻叩柴门，扬声询问。',
      addressedCharacterIds: [],
      timeAdvanceMs: 10_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(/hard action outcome/i);
  });

  it('lets present Zhuge Jun answer the second visit before Liu Bei writes his letter', () => {
    let state = advanceWorldClock(createAct3WorldInitialState(), 60_000);
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    state = applyAction(state, 'liu-bei', 'world-action.act3.confirm-first-visit-absence');
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    state = parseWorldState({
      ...state,
      attractors: state.attractors.map((attractor, index) =>
        index === 1 ? { ...attractor, status: 'bridging', pressure: 100 } : attractor,
      ),
    });

    expect(nextAct3WorldOpportunity(state)).toMatchObject({ actorId: 'zhuge-jun' });
    expect(
      buildAct3WorldEvolutionRequest(
        state,
        'request.world.second-visit-zhuge-jun',
        'zhuge-jun',
      ).allowedActions.map((action) => action.actionTag),
    ).toContain('world-action.act3.confirm-second-visit-absence');

    state = applyAction(state, 'zhuge-jun', 'world-action.act3.confirm-second-visit-absence');
    state = applyAction(state, 'liu-bei', 'world-action.act3.liu-bei-write-letter');
    state = advanceWorldToNextOpportunity(state);
    expect(nextAct3WorldOpportunity(state)).toMatchObject({ actorId: 'zhuge-jun' });
    expect(
      buildAct3WorldEvolutionRequest(
        state,
        'request.world.letter-handoff-zhuge-jun',
        'zhuge-jun',
      ).allowedActions.map((action) => action.actionTag),
    ).toContain('world-action.act3.zhuge-jun-receive-letter');
  });
});

describe('third-act history invariants', () => {
  it("requires two distinct visits, Liu Bei's own letter, and a return-road decision", () => {
    const state = completeThirdActHistory();
    expect(state.attractors.every((attractor) => attractor.status === 'satisfied')).toBe(true);
    expect(state.facts).toMatchObject({
      'fact.act3.visit-count': 2,
      'fact.act3.player-met-kongming': false,
      'fact.act3.letter-written-by-liu-bei': true,
      'fact.act3.letter-received-by-zhuge-jun': true,
      'fact.act3.third-visit-decided': true,
    });
    expect(state.sceneId).toBe('scene.act3.complete');
  });

  it('rejects an AI text that claims the forbidden early meeting', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.illegal-knowledge',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.observe-situation',
      publicText: '我已经见到孔明，并与他谈妥出山。',
      observableAction: '刘备站在新野住处。',
      addressedCharacterIds: [],
      timeAdvanceMs: 0,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '平静',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });
    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(/early meeting/i);
  });

  it('rejects an observable cottage location while the actor is still in Xinye', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.illegal-location-description',
      'zhang-fei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.observe-situation',
      publicText: '且看此行如何。',
      observableAction: '张飞抱臂望向草庐院门。',
      addressedCharacterIds: [],
      timeAdvanceMs: 0,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '平静',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(/unavailable location/i);
  });
});

describe('world continuation progress safety', () => {
  it('rejects an actor repeating an already accepted line verbatim', () => {
    let state = advanceWorldToNextOpportunity(createAct3WorldInitialState());
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.duplicate-actor-text',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: ACT3_ADVANCE_STORY_ACTION,
      publicText: state.eventLog.at(-1)!.publicText,
      observableAction: '刘备一行已经抵达隆中草庐外。',
      addressedCharacterIds: [],
      timeAdvanceMs: 60_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /repeats previously accepted text/i,
    );
  });

  it('rejects a story bridge whose text moves opposite to its structured destination', () => {
    let state = advanceWorldClock(createAct3WorldInitialState(), 60_000);
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    state = applyAction(state, 'liu-bei', 'world-action.act3.confirm-first-visit-absence');
    state = applyAction(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.opposite-story-direction',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: ACT3_ADVANCE_STORY_ACTION,
      publicText: '我们且回去，改日再来。',
      observableAction: '刘备沿来路离开隆中。',
      addressedCharacterIds: [],
      timeAdvanceMs: 60_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /progression destination/i,
    );
  });
});

describe('world continuation repetition safety', () => {
  it('rejects a second unchanged preparation instead of making the player wait for a paraphrase', () => {
    let state = advanceWorldToNextOpportunity(createAct3WorldInitialState());
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    state = advanceWorldToNextOpportunity(state);
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.repeated-preparation',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.continue-current-goal',
      publicText: '这就启程往隆中去。',
      observableAction: '刘备又一次整了整衣冠。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /action is not allowed/i,
    );
    expect(request.constraints).toContain(
      '“继续现场”只是玩家操作界面节奏，不是玩家角色说话、同意、承诺或采取行动；不得写成“好，你既然愿意”等回应。本轮必须一次推进到allowedActions所描述的下一个有意义剧情现场，不得换一种说法重复同一决定、准备、赶路或动作。',
    );
  });

  it('rejects treating Continue as an unspoken player agreement', () => {
    let state = advanceWorldToNextOpportunity(createAct3WorldInitialState());
    state = applyAction(state, 'liu-bei', 'world-action.act3.continue-current-goal');
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.unspoken-player-agreement',
      'liu-bei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: ACT3_ADVANCE_STORY_ACTION,
      publicText: '好，你既有心，便随我同去。如今我们已到草庐外。',
      observableAction: '一行人在柴门前停下。',
      addressedCharacterIds: [],
      timeAdvanceMs: 60_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /unrecorded player agreement/i,
    );
  });
});
