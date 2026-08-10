import { ACT3_HISTORY_ATTRACTORS } from '@longzhong/chapter-content';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseWorldState,
  stableId,
  type AiWorldAllowedAction,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type CharacterId,
  type HistoryAttractorProgress,
  type WorldCharacterState,
  type WorldPauseReason,
  type WorldState,
  type WorldTrustEvidenceKind,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';

export interface WorldOpportunity {
  readonly actorId: CharacterId;
  readonly reason: 'character_decision' | 'history_pressure' | 'player_input';
  readonly attractorId: string | null;
}

const TRUST_DELTA: Readonly<Record<WorldTrustEvidenceKind, number>> = {
  kept_promise: 4,
  accurate_report: 3,
  overreach: -4,
  deception: -8,
  repair: 2,
  considered_expression: 1,
};

const PERSONA: Readonly<Record<string, string>> = {
  'liu-bei': '温厚而有决断。先问人会受什么影响，再问事情能否成功；以实际托付表达认可。',
  'guan-yu': '重名实、秩序与所托。愿听证据，不因主公偏爱而盲从。',
  'zhang-fei': '直率而敏锐，关心兄长是否受辱、风险是否公平；不爱空话。',
  'zhuge-jun': '平静守礼，如实说明兄长去向，不替兄长许诺。',
  'cui-zhouping': '旷达而审慎，从治乱与时势质疑求贤者的急切。',
  'shi-guangyuan': '从容论学，不把名声当成结论，也不替孔明承诺。',
  'meng-gongwei': '看重来意是否诚实，愿谈处境但不泄露朋友私事。',
  'huang-chengyan': '旷达而有观察力，以日常言谈检验来客是否只求捷径。',
  'longzhong-farmer': '按亲眼所见说话，关心田亩与生活，不迎合外来权贵。',
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function progressAtTime(
  progress: HistoryAttractorProgress,
  simulationTimeMs: number,
): HistoryAttractorProgress {
  if (progress.status === 'satisfied') return progress;
  const definition = ACT3_HISTORY_ATTRACTORS.find(
    (candidate) => candidate.attractorId === progress.attractorId,
  );
  if (definition === undefined) return progress;
  const pressure =
    simulationTimeMs <= definition.targetTimeMs
      ? 0
      : simulationTimeMs >= definition.latestTimeMs
        ? 100
        : Math.round(
            ((simulationTimeMs - definition.targetTimeMs) /
              (definition.latestTimeMs - definition.targetTimeMs)) *
              100,
          );
  return {
    ...progress,
    pressure,
    status: pressure === 100 ? 'bridging' : 'pending',
  };
}

export function pauseWorld(state: WorldState, reason: WorldPauseReason): WorldState {
  if (state.paused && state.pauseReason === reason) return state;
  return parseWorldState({ ...state, paused: true, pauseReason: reason });
}

export function resumeWorld(state: WorldState): WorldState {
  if (!state.paused) return state;
  return parseWorldState({ ...state, paused: false, pauseReason: null });
}

export function advanceWorldClock(state: WorldState, elapsedMs: number): WorldState {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) {
    throw new RangeError('World clock elapsedMs must be a non-negative integer');
  }
  if (state.paused || elapsedMs === 0) return state;
  const simulationTimeMs = state.simulationTimeMs + elapsedMs;
  return parseWorldState({
    ...state,
    simulationTimeMs,
    attractors: state.attractors.map((item) => progressAtTime(item, simulationTimeMs)),
  });
}

function nextEventId(state: WorldState) {
  return stableId.domainEvent(`event.world.${state.revision + 1}`);
}

export function recordPlayerWorldInput(
  state: WorldState,
  commandId: string,
  playerText: string,
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.processedCommandIds.includes(commandId)) return state;
  const text = playerText.trim();
  if (text.length === 0 || text.length > 1_000) {
    throw new RangeError('Player world input must contain 1-1000 characters');
  }
  const eventId = nextEventId(state);
  const revision = state.revision + 1;
  const audienceCharacterIds = state.characterStates
    .filter(
      (character) =>
        character.present && character.locationId === state.playerState.locationId,
    )
    .map((character) => character.characterId);
  return parseWorldState({
    ...state,
    revision,
    eventLog: [
      ...state.eventLog,
      {
        eventId,
        revision,
        occurredAtMs: state.simulationTimeMs,
        kind: 'player_utterance',
        actorId: 'player',
        audienceCharacterIds,
        actionTag: 'world-action.player.free-input',
        publicText: text,
        observableAction: null,
      },
    ],
    characterStates: state.characterStates.map((character) =>
      audienceCharacterIds.includes(character.characterId)
        ? { ...character, memoryEventIds: [...character.memoryEventIds, eventId] }
        : character,
    ),
    processedCommandIds: [...state.processedCommandIds, commandId],
  });
}

function prerequisitesSatisfied(state: WorldState, attractorId: string): boolean {
  const definition = ACT3_HISTORY_ATTRACTORS.find((item) => item.attractorId === attractorId);
  if (definition === undefined) return false;
  return definition.prerequisiteAttractorIds.every(
    (prerequisiteId) =>
      state.attractors.find((item) => item.attractorId === prerequisiteId)?.status === 'satisfied',
  );
}

export function nextAct3WorldOpportunity(state: WorldState): WorldOpportunity | null {
  if (state.paused) return null;
  const pressured = state.attractors.find(
    (item) =>
      item.status === 'bridging' && prerequisitesSatisfied(state, item.attractorId),
  );
  if (pressured !== undefined) {
    const definition = ACT3_HISTORY_ATTRACTORS.find(
      (item) => item.attractorId === pressured.attractorId,
    );
    const owner = state.characterStates.find(
      (character) =>
        character.characterId === definition?.ownerCharacterId && character.present,
    );
    if (owner !== undefined) {
      return {
        actorId: owner.characterId,
        reason: 'history_pressure',
        attractorId: pressured.attractorId,
      };
    }
  }
  const latestPlayerEvent = state.eventLog.at(-1);
  if (latestPlayerEvent?.actorId === 'player') {
    const actor = state.characterStates.find(
      (character) =>
        character.present &&
        character.locationId === state.playerState.locationId &&
        latestPlayerEvent.audienceCharacterIds.includes(character.characterId),
    );
    if (actor !== undefined) {
      return { actorId: actor.characterId, reason: 'player_input', attractorId: null };
    }
  }
  const due = state.characterStates
    .filter((character) => character.present && character.nextDecisionAtMs <= state.simulationTimeMs)
    .sort((left, right) => {
      const depth = { core: 0, supporting: 1, transient: 2 } as const;
      return (
        left.nextDecisionAtMs - right.nextDecisionAtMs ||
        depth[left.memoryDepth] - depth[right.memoryDepth]
      );
    })[0];
  return due === undefined
    ? null
    : { actorId: due.characterId, reason: 'character_decision', attractorId: null };
}

const TRAVEL_CONNECTIONS: Readonly<Record<string, readonly string[]>> = {
  [ACT3_WORLD_LOCATIONS.xinye]: [ACT3_WORLD_LOCATIONS.road],
  [ACT3_WORLD_LOCATIONS.road]: [
    ACT3_WORLD_LOCATIONS.xinye,
    ACT3_WORLD_LOCATIONS.foothill,
    ACT3_WORLD_LOCATIONS.returnRoad,
  ],
  [ACT3_WORLD_LOCATIONS.foothill]: [
    ACT3_WORLD_LOCATIONS.road,
    ACT3_WORLD_LOCATIONS.cottage,
    ACT3_WORLD_LOCATIONS.village,
  ],
  [ACT3_WORLD_LOCATIONS.cottage]: [
    ACT3_WORLD_LOCATIONS.foothill,
    ACT3_WORLD_LOCATIONS.returnRoad,
  ],
  [ACT3_WORLD_LOCATIONS.village]: [ACT3_WORLD_LOCATIONS.foothill],
  [ACT3_WORLD_LOCATIONS.returnRoad]: [
    ACT3_WORLD_LOCATIONS.cottage,
    ACT3_WORLD_LOCATIONS.road,
  ],
};

function genericActions(
  state: WorldState,
  actor: WorldCharacterState,
  hasPlayerInput: boolean,
): AiWorldAllowedAction[] {
  const locations = TRAVEL_CONNECTIONS[actor.locationId] ?? [];
  return [
    ...(hasPlayerInput
      ? [
          {
            actionTag: 'world-action.act3.respond-to-player',
            kind: 'speak' as const,
            description: '准确回应玩家刚刚表达的意思，不替玩家补充未说内容',
            allowedLocationIds: [],
          },
        ]
      : []),
    {
      actionTag: 'world-action.act3.continue-current-goal',
      kind: 'act' as const,
      description: '依据当前目标采取一项不完成硬历史节点的现场行动',
      allowedLocationIds: [],
    },
    {
      actionTag: 'world-action.act3.observe-situation',
      kind: 'observe' as const,
      description: '观察当前环境或在场人物，并只使用自己可知的信息',
      allowedLocationIds: [],
    },
    {
      actionTag: 'world-action.act3.move',
      kind: 'move' as const,
      description: '在当前可达地点之间移动；刘备带队移动时随行者自然跟随',
      allowedLocationIds: locations,
    },
    {
      actionTag: 'world-action.act3.wait',
      kind: 'wait' as const,
      description: '保持当前意图，让现场时间自然流逝',
      allowedLocationIds: [],
    },
  ];
}

function hardActions(state: WorldState, actorId: CharacterId): AiWorldAllowedAction[] {
  if (actorId === 'liu-bei') {
    const first = state.attractors[0];
    if (
      first?.status !== 'satisfied' &&
      state.simulationTimeMs >= ACT3_HISTORY_ATTRACTORS[0]!.earliestTimeMs &&
      state.characterStates.find((item) => item.characterId === actorId)?.locationId ===
        ACT3_WORLD_LOCATIONS.cottage
    ) {
      return [
        {
          actionTag: 'world-action.act3.confirm-first-visit-absence',
          kind: 'observe',
          description: '依据当场可见和可询问信息确认第一次未见诸葛亮',
          allowedLocationIds: [],
        },
      ];
    }
    const second = state.attractors[1];
    if (
      first?.status === 'satisfied' &&
      second?.status !== 'satisfied' &&
      state.facts['fact.act3.returned-after-first-visit'] === true &&
      state.facts['fact.act3.second-visit-arrived'] === true &&
      state.simulationTimeMs >= ACT3_HISTORY_ATTRACTORS[1]!.earliestTimeMs &&
      state.characterStates.find((item) => item.characterId === actorId)?.locationId ===
        ACT3_WORLD_LOCATIONS.cottage
    ) {
      return [
        {
          actionTag: 'world-action.act3.confirm-second-visit-absence',
          kind: 'observe',
          description: '确认第二次仍未见诸葛亮，同时不把第一次经历复制为同一段话',
          allowedLocationIds: [],
        },
      ];
    }
    if (
      second?.status === 'satisfied' &&
      state.simulationTimeMs >= ACT3_HISTORY_ATTRACTORS[2]!.earliestTimeMs &&
      state.facts['fact.act3.letter-written-by-liu-bei'] !== true
    ) {
      return [
        {
          actionTag: 'world-action.act3.liu-bei-write-letter',
          kind: 'act',
          description: '刘备本人借纸笔写下求贤书信',
          allowedLocationIds: [],
        },
      ];
    }
    if (
      state.attractors[2]?.status === 'satisfied' &&
      state.attractors[3]?.status !== 'satisfied' &&
      state.simulationTimeMs >= ACT3_HISTORY_ATTRACTORS[3]!.earliestTimeMs &&
      state.characterStates.find((item) => item.characterId === actorId)?.locationId !==
        ACT3_WORLD_LOCATIONS.cottage
    ) {
      return [
        {
          actionTag: 'world-action.act3.decide-third-visit',
          kind: 'speak',
          description: '刘备在回程判断仍应择日第三次来访',
          allowedLocationIds: [],
        },
      ];
    }
  }
  if (
    actorId === 'zhuge-jun' &&
    state.facts['fact.act3.letter-written-by-liu-bei'] === true &&
    state.facts['fact.act3.letter-received-by-zhuge-jun'] !== true &&
    state.simulationTimeMs >= ACT3_HISTORY_ATTRACTORS[2]!.earliestTimeMs
  ) {
    return [
      {
        actionTag: 'world-action.act3.zhuge-jun-receive-letter',
        kind: 'act',
        description: '诸葛均当面接过刘备亲笔书信并答应转交',
        allowedLocationIds: [],
      },
    ];
  }
  return [];
}

function relevantEvents(state: WorldState, actor: WorldCharacterState): readonly WorldState['eventLog'][number][] {
  const limit = actor.memoryDepth === 'core' ? 20 : actor.memoryDepth === 'supporting' ? 10 : 5;
  return state.eventLog
    .filter(
      (event) =>
        event.actorId === actor.characterId ||
        event.audienceCharacterIds.includes(actor.characterId) ||
        actor.memoryEventIds.includes(event.eventId),
    )
    .slice(-limit);
}

export function buildAct3WorldEvolutionRequest(
  state: WorldState,
  requestId: string,
  actorId: CharacterId | string,
  playerInput?: string,
): AiWorldEvolutionRequest {
  const characterId = stableId.character(actorId);
  const actor = state.characterStates.find((item) => item.characterId === characterId);
  if (actor === undefined || !actor.present) throw new Error('World actor is not present');
  const definition = state.attractors.find((item) => item.status !== 'satisfied');
  const allowedActions = [
    ...genericActions(state, actor, playerInput !== undefined),
    ...hardActions(state, characterId),
  ];
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    simulationTimeMs: state.simulationTimeMs,
    actor: {
      characterId,
      locationId: actor.locationId,
      persona: PERSONA[characterId] ?? '只根据自己所知与当前处境行动。',
      trustToPlayer: actor.trustToPlayer,
      beliefs: actor.beliefs.map((belief) => ({
        beliefId: belief.beliefId,
        proposition: belief.proposition,
        confidence: belief.confidence,
      })),
      goals: actor.goals,
      emotionalState: actor.emotionalState,
      relevantMemories: relevantEvents(state, actor).map(
        (event) => `${event.actorId}：${event.publicText}`,
      ),
    },
    visibleEvents: relevantEvents(state, actor).map((event) => ({
      eventId: event.eventId,
      actorId: event.actorId,
      text: event.publicText,
    })),
    allowedActions,
    constraints: [
      '两次拜访都不能见到诸葛亮，也不能声称已经见过。',
      '刘备亲笔写信，诸葛均接收；玩家和其他人物不得代写代递。',
      '不要提及系统、模型、吸引子、数值或未来必然事件。',
      ...(definition?.status === 'bridging'
        ? ['当前历史节点压力已高，只能用符合人物动机的桥接行动接近它。']
        : []),
    ],
    ...(playerInput === undefined ? {} : { playerInput }),
    repairOfRequestId: null,
  });
}

function updateBeliefs(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  let beliefs = [...actor.beliefs];
  for (const update of response.beliefUpdates) {
    const existing = beliefs.find((belief) => belief.beliefId === update.beliefId);
    const next = {
      beliefId: update.beliefId,
      proposition: update.proposition,
      confidence: update.confidence,
      evidenceEventIds: [
        ...(existing?.evidenceEventIds ?? []),
        ...(update.evidenceKind === 'supports' ? [eventId] : []),
      ],
      contradictionEventIds: [
        ...(existing?.contradictionEventIds ?? []),
        ...(update.evidenceKind === 'contradicts' ? [eventId] : []),
      ],
      updatedRevision: revision,
    };
    beliefs = [...beliefs.filter((belief) => belief.beliefId !== update.beliefId), next];
  }
  return beliefs;
}

function updateTrust(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  let trust = actor.trustToPlayer;
  const evidence = [...actor.trustEvidence];
  response.evidence.forEach((item, index) => {
    const delta = TRUST_DELTA[item.kind];
    trust = clamp(trust + delta);
    evidence.push({
      evidenceId: `trust-evidence.${actor.characterId}.${revision}.${index + 1}`,
      kind: item.kind,
      sourceEventId: eventId,
      summary: item.summary,
      delta,
      resultingTrust: trust,
    });
  });
  return { trust, evidence };
}

function satisfyAttractor(
  attractors: readonly HistoryAttractorProgress[],
  attractorId: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  return attractors.map((item) =>
    item.attractorId === attractorId
      ? { ...item, status: 'satisfied' as const, pressure: 100, satisfiedByEventId: eventId }
      : item,
  );
}

function applyHardAction(
  state: WorldState,
  actionTag: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  let facts = { ...state.facts };
  let attractors = [...state.attractors];
  let sceneId: string = state.sceneId;
  if (actionTag === 'world-action.act3.confirm-first-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 1 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.first-visit-absence', eventId);
    sceneId = 'scene.act3.between-visits';
  } else if (actionTag === 'world-action.act3.confirm-second-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 2 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.second-visit-absence', eventId);
    sceneId = 'scene.act3.second-visit-cottage';
  } else if (actionTag === 'world-action.act3.liu-bei-write-letter') {
    facts = { ...facts, 'fact.act3.letter-written-by-liu-bei': true };
  } else if (actionTag === 'world-action.act3.zhuge-jun-receive-letter') {
    facts = { ...facts, 'fact.act3.letter-received-by-zhuge-jun': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.liu-bei-letter', eventId);
    sceneId = 'scene.act3.return-after-second-visit';
  } else if (actionTag === 'world-action.act3.decide-third-visit') {
    facts = { ...facts, 'fact.act3.third-visit-decided': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.decide-third-visit', eventId);
    sceneId = 'scene.act3.complete';
  }
  return { facts, attractors, sceneId };
}

function moveWorldGroup(
  state: WorldState,
  actor: WorldCharacterState,
  destination: string | null,
) {
  if (destination === null) {
    return {
      playerState: state.playerState,
      characters: state.characterStates,
      facts: state.facts,
      sceneId: state.sceneId,
    };
  }
  const source = actor.locationId;
  const leadingGroup = actor.characterId === 'liu-bei';
  const firstVisitComplete = state.attractors[0]?.status === 'satisfied';
  const characters = state.characterStates.map((character) => {
    if (character.characterId === actor.characterId) return { ...character, locationId: destination };
    if (
      leadingGroup &&
      character.memoryDepth === 'core' &&
      character.present &&
      character.locationId === source
    ) {
      return { ...character, locationId: destination };
    }
    if (
      destination === character.locationId &&
      character.memoryDepth !== 'core' &&
      (character.characterId !== 'zhuge-jun' || firstVisitComplete)
    ) {
      return { ...character, present: true };
    }
    return character;
  });
  const departedAfterFirstVisit =
    leadingGroup &&
    source === ACT3_WORLD_LOCATIONS.cottage &&
    destination !== ACT3_WORLD_LOCATIONS.cottage &&
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied';
  const arrivedForSecondVisit =
    leadingGroup &&
    destination === ACT3_WORLD_LOCATIONS.cottage &&
    state.facts['fact.act3.returned-after-first-visit'] === true &&
    state.attractors[1]?.status !== 'satisfied';
  return {
    playerState:
      leadingGroup && state.playerState.locationId === source
        ? { ...state.playerState, locationId: destination }
        : state.playerState,
    characters,
    facts: {
      ...state.facts,
      ...(departedAfterFirstVisit ? { 'fact.act3.returned-after-first-visit': true } : {}),
      ...(arrivedForSecondVisit ? { 'fact.act3.second-visit-arrived': true } : {}),
    },
    sceneId: arrivedForSecondVisit ? 'scene.act3.second-visit-arrival' : state.sceneId,
  };
}

function claimsForbiddenEarlyMeeting(text: string): boolean {
  const normalized = text.replaceAll(/\s/gu, '');
  return /(?:见到|见过|会见|相见)(?:了)?(?:孔明|诸葛亮)|(?:孔明|诸葛亮)(?:已经)?(?:现身|出来相见|就在眼前)/u.test(
    normalized,
  );
}

export function applyAct3WorldProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.revision !== request.worldRevision) throw new TypeError('World request revision is stale');
  assertAiWorldEvolutionResponseMatchesRequest(request, response);
  if (claimsForbiddenEarlyMeeting(`${response.publicText}${response.observableAction}`)) {
    throw new TypeError('World proposal claims an impossible early meeting with Kongming');
  }
  if (response.evidence.length > 0 && request.playerInput === undefined) {
    throw new TypeError('Trust evidence requires a player interaction');
  }
  const actor = state.characterStates.find(
    (character) => character.characterId === request.actor.characterId && character.present,
  );
  if (actor === undefined) throw new TypeError('World proposal actor is not present');
  for (const addressedId of response.addressedCharacterIds) {
    const addressed = state.characterStates.find((character) => character.characterId === addressedId);
    if (addressed === undefined || !addressed.present || addressed.locationId !== actor.locationId) {
      throw new TypeError('World proposal addresses an unavailable character');
    }
  }
  const eventId = nextEventId(state);
  const revision = state.revision + 1;
  const occurredAtMs = state.simulationTimeMs + response.timeAdvanceMs;
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const event = {
    eventId,
    revision,
    occurredAtMs,
    kind: action.kind === 'speak' ? ('npc_utterance' as const) : ('npc_action' as const),
    actorId: actor.characterId,
    audienceCharacterIds: response.addressedCharacterIds,
    actionTag: response.actionTag,
    publicText: response.publicText,
    observableAction: response.observableAction,
  };
  const trust = updateTrust(actor, response, eventId, revision);
  const moved = moveWorldGroup(state, actor, response.destinationLocationId);
  let characters = moved.characters.map((character) => {
    const observed =
      character.characterId === actor.characterId ||
      response.addressedCharacterIds.includes(character.characterId) ||
      (character.present && character.locationId === actor.locationId);
    if (character.characterId !== actor.characterId) {
      return observed
        ? { ...character, memoryEventIds: [...character.memoryEventIds, eventId] }
        : character;
    }
    return {
      ...character,
      trustToPlayer: trust.trust,
      trustEvidence: trust.evidence,
      beliefs: updateBeliefs(character, response, eventId, revision),
      goals: response.goalUpdate === null ? character.goals : [response.goalUpdate],
      emotionalState: response.emotionalState,
      memoryEventIds: [...character.memoryEventIds, eventId],
      nextDecisionAtMs: occurredAtMs + response.nextDecisionInMs,
    };
  });
  const hard = applyHardAction({ ...state, facts: moved.facts }, response.actionTag, eventId);
  return parseWorldState({
    ...state,
    revision,
    simulationTimeMs: occurredAtMs,
    sceneId: hard.sceneId === state.sceneId ? moved.sceneId : hard.sceneId,
    playerState: moved.playerState,
    characterStates: characters,
    facts: hard.facts,
    attractors: hard.attractors.map((item) => progressAtTime(item, occurredAtMs)),
    eventLog: [...state.eventLog, event],
  });
}
