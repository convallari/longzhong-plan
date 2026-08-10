import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  parseWorldState,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  createAct3WorldInitialState,
  advanceWorldToNextOpportunity,
  advanceWorldClock,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  nextAct3WorldOpportunity,
  pauseWorld,
  recordPlayerWorldInput,
  resumeWorld,
} from '../../packages/game-domain/src/index';

let requestSequence = 0;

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
  return applyAct3WorldProposal(
    state,
    request,
    parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag,
      publicText: `现场推进：${actionTag}`,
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
  it('advances only the background scheduler during active play', () => {
    const state = createAct3WorldInitialState();
    const advanced = advanceWorldClock(state, 2_000);
    expect(advanced.simulationTimeMs).toBe(0);
    expect(
      advanced.characterStates.find((character) => character.characterId === 'liu-bei')
        ?.nextDecisionAtMs,
    ).toBe(1_000);
    const paused = pauseWorld(state, 'player');
    expect(advanceWorldClock(paused, 20_000)).toEqual(paused);
    expect(resumeWorld(paused)).toMatchObject({ paused: false, pauseReason: null });
  });

  it('finds a due character without inventing a fixed next page', () => {
    const state = advanceWorldClock(createAct3WorldInitialState(), 3_000);
    expect(nextAct3WorldOpportunity(state)).toMatchObject({
      actorId: 'liu-bei',
      reason: 'character_decision',
    });
    expect(state.sceneId).toBe('scene.act3.prepare-first-visit');
  });

  it('turns a player continue action into narrative readiness without real-time waiting', () => {
    const ready = advanceWorldToNextOpportunity(createAct3WorldInitialState());

    expect(nextAct3WorldOpportunity(ready)).toMatchObject({
      actorId: 'liu-bei',
      reason: 'character_decision',
    });
    expect(
      ready.characterStates.find((character) => character.characterId === 'liu-bei')
        ?.nextDecisionAtMs,
    ).toBe(0);
    expect(ready.simulationTimeMs).toBe(0);
  });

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

describe('world action safety', () => {
  it("never offers meeting Kongming or writing Liu Bei's letter to another actor", () => {
    const state = advanceWorldClock(createAct3WorldInitialState(), 400_000);
    const liuRequest = buildAct3WorldEvolutionRequest(
      state,
      'request.world.actions.liu',
      'liu-bei',
    );
    const zhangRequest = buildAct3WorldEvolutionRequest(
      state,
      'request.world.actions.zhang',
      'zhang-fei',
    );
    expect(liuRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.meet-kongming',
    );
    expect(zhangRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.liu-bei-write-letter',
    );
    expect(zhangRequest.allowedActions.map((action) => action.actionTag)).not.toContain(
      'world-action.act3.move',
    );
  });
});

function completeThirdActHistory(): WorldState {
  let state = advanceWorldClock(createAct3WorldInitialState(), 60_000);
  state = applyAction(
    state,
    'liu-bei',
    'world-action.act3.move',
    'location.act3.longzhong-road',
    60_000,
  );
  state = applyAction(
    state,
    'liu-bei',
    'world-action.act3.move',
    'location.act3.longzhong-foothill',
  );
  state = applyAction(state, 'liu-bei', 'world-action.act3.move', 'location.act3.cottage-exterior');
  state = applyAction(state, 'liu-bei', 'world-action.act3.confirm-first-visit-absence');

  state = advanceWorldClock(state, 360_000);
  expect(
    buildAct3WorldEvolutionRequest(
      state,
      'request.world.no-fake-second',
      'liu-bei',
    ).allowedActions.map((action) => action.actionTag),
  ).not.toContain('world-action.act3.confirm-second-visit-absence');

  state = applyAction(
    state,
    'liu-bei',
    'world-action.act3.move',
    'location.act3.return-road',
    360_000,
  );
  state = applyAction(state, 'liu-bei', 'world-action.act3.move', 'location.act3.cottage-exterior');
  state = applyAction(
    state,
    'liu-bei',
    'world-action.act3.confirm-second-visit-absence',
    null,
    300_000,
  );
  state = advanceWorldClock(state, 300_000);
  state = applyAction(state, 'liu-bei', 'world-action.act3.liu-bei-write-letter', null, 300_000);
  state = applyAction(state, 'zhuge-jun', 'world-action.act3.zhuge-jun-receive-letter');
  state = applyAction(state, 'liu-bei', 'world-action.act3.move', 'location.act3.return-road');
  state = advanceWorldClock(state, 120_000);
  return applyAction(state, 'liu-bei', 'world-action.act3.decide-third-visit', null, 120_000);
}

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
      /repeats the actor previous preparation/i,
    );
    expect(request.constraints).toContain(
      '玩家刚刚主动继续现场。本轮必须产生区别于自己上一事件的新进展，不得换一种说法重复同一决定、准备或动作；若已经说要启程且move可用，应实际移动到一个可达地点。',
    );
  });
});

describe('world semantic provenance safety', () => {
  it('rejects attributing the player laughter to Liu Bei', () => {
    const state = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.player-laugh-attribution',
      '哈哈',
    );
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.player-laugh-attribution',
      'zhang-fei',
      '哈哈',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.respond-to-player',
      publicText: '兄长笑什么？莫非觉得我说得太直？',
      observableAction: '张飞看向你。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '直率',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /attributes the player input/i,
    );
  });

  it('rejects claiming two failed visits before either visit occurred', () => {
    const state = createAct3WorldInitialState();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.unoccurred-visits',
      'zhang-fei',
    );
    const response = parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: 'world-action.act3.observe-situation',
      publicText: '两次都扑空，我心里自然不痛快。',
      observableAction: '张飞抱臂而立。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence: [],
      beliefUpdates: [],
      goalUpdate: null,
      emotionalState: '不快',
      destinationLocationId: null,
      nextDecisionInMs: 45_000,
    });

    expect(() => applyAct3WorldProposal(state, request, response)).toThrow(
      /unrecorded visit history/i,
    );
  });
});
