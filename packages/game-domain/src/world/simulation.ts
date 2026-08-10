import { ACT3_HISTORY_ATTRACTORS } from '@longzhong/chapter-content';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionRequest,
  parseWorldState,
  stableId,
  type AiWorldAllowedAction,
  type AiWorldEvolutionRequest,
  type CharacterId,
  type WorldCharacterState,
  type WorldPauseReason,
  type WorldState,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';

export interface WorldOpportunity {
  readonly actorId: CharacterId;
  readonly reason: 'character_decision' | 'history_pressure' | 'player_input';
  readonly attractorId: string | null;
}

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
  return parseWorldState({
    ...state,
    characterStates: state.characterStates.map((character) => ({
      ...character,
      nextDecisionAtMs: Math.max(0, character.nextDecisionAtMs - elapsedMs),
    })),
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
      (character) => character.present && character.locationId === state.playerState.locationId,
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

const CHARACTER_ADDRESS_ALIASES: Readonly<Record<string, readonly string[]>> = {
  'liu-bei': ['刘备', '刘使君', '主公'],
  'guan-yu': ['关羽', '关云长', '云长', '关将军'],
  'zhang-fei': ['张飞', '张翼德', '翼德', '张将军', '三将军'],
  'zhuge-jun': ['诸葛均', '诸葛先生'],
};

function currentAttractorOwner(state: WorldState): WorldCharacterState | undefined {
  const next = state.attractors.find((item) => item.status !== 'satisfied');
  const definition = ACT3_HISTORY_ATTRACTORS.find((item) => item.attractorId === next?.attractorId);
  return state.characterStates.find(
    (character) =>
      character.characterId === definition?.ownerCharacterId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
}

function firstAliasIndex(text: string, aliases: readonly string[]): number {
  const indexes = aliases.map((alias) => text.indexOf(alias)).filter((index) => index >= 0);
  return indexes.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...indexes);
}

function explicitlyAddressedCharacter(
  state: WorldState,
  event: WorldState['eventLog'][number],
): WorldCharacterState | undefined {
  return state.characterStates
    .filter(
      (character) =>
        character.present &&
        character.locationId === state.playerState.locationId &&
        event.audienceCharacterIds.includes(character.characterId),
    )
    .map((character) => ({
      character,
      mentionIndex: firstAliasIndex(
        event.publicText,
        CHARACTER_ADDRESS_ALIASES[character.characterId] ?? [],
      ),
    }))
    .filter((candidate) => Number.isFinite(candidate.mentionIndex) && candidate.mentionIndex >= 0)
    .sort((left, right) => left.mentionIndex - right.mentionIndex)[0]?.character;
}

function recentInterlocutor(
  state: WorldState,
  playerEvent: WorldState['eventLog'][number],
): WorldCharacterState | undefined {
  const previousActorId = [...state.eventLog]
    .slice(0, -1)
    .reverse()
    .find((event) => event.actorId !== 'player')?.actorId;
  return state.characterStates.find(
    (character) =>
      character.characterId === previousActorId &&
      character.present &&
      character.locationId === state.playerState.locationId &&
      playerEvent.audienceCharacterIds.includes(character.characterId),
  );
}

export function nextAct3WorldOpportunity(state: WorldState): WorldOpportunity | null {
  if (state.paused) return null;
  const latestPlayerEvent = state.eventLog.at(-1);
  if (latestPlayerEvent?.actorId === 'player') {
    const actor =
      explicitlyAddressedCharacter(state, latestPlayerEvent) ??
      recentInterlocutor(state, latestPlayerEvent) ??
      currentAttractorOwner(state);
    if (actor !== undefined) {
      return { actorId: actor.characterId, reason: 'player_input', attractorId: null };
    }
  }
  const pressured = state.attractors.find(
    (item) => item.status === 'bridging' && prerequisitesSatisfied(state, item.attractorId),
  );
  if (pressured !== undefined) {
    const definition = ACT3_HISTORY_ATTRACTORS.find(
      (item) => item.attractorId === pressured.attractorId,
    );
    const owner = state.characterStates.find(
      (character) => character.characterId === definition?.ownerCharacterId && character.present,
    );
    if (owner !== undefined) {
      return {
        actorId: owner.characterId,
        reason: 'history_pressure',
        attractorId: pressured.attractorId,
      };
    }
  }
  const sceneLead = currentAttractorOwner(state);
  const due = state.characterStates
    .filter((character) => character.present && character.nextDecisionAtMs === 0)
    .filter((character) => character.characterId === sceneLead?.characterId)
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

export function advanceWorldToNextOpportunity(state: WorldState): WorldState {
  if (state.paused || nextAct3WorldOpportunity(state) !== null) return state;
  const sceneLead = currentAttractorOwner(state);
  if (sceneLead === undefined) return state;
  return advanceWorldClock(state, sceneLead.nextDecisionAtMs);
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
  [ACT3_WORLD_LOCATIONS.cottage]: [ACT3_WORLD_LOCATIONS.foothill, ACT3_WORLD_LOCATIONS.returnRoad],
  [ACT3_WORLD_LOCATIONS.village]: [ACT3_WORLD_LOCATIONS.foothill],
  [ACT3_WORLD_LOCATIONS.returnRoad]: [ACT3_WORLD_LOCATIONS.cottage, ACT3_WORLD_LOCATIONS.road],
};

function genericActions(
  state: WorldState,
  actor: WorldCharacterState,
  hasPlayerInput: boolean,
): AiWorldAllowedAction[] {
  const locations = TRAVEL_CONNECTIONS[actor.locationId] ?? [];
  const canLeadMovement = actor.characterId === 'liu-bei' || actor.memoryDepth !== 'core';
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
    ...(canLeadMovement
      ? [
          {
            actionTag: 'world-action.act3.move',
            kind: 'move' as const,
            description: '在当前可达地点之间移动；刘备带队移动时随行者自然跟随',
            allowedLocationIds: locations,
          },
        ]
      : []),
    {
      actionTag: 'world-action.act3.wait',
      kind: 'wait' as const,
      description: '保持当前意图，让现场时间自然流逝',
      allowedLocationIds: [],
    },
  ];
}

function liuBeiHardActions(state: WorldState): AiWorldAllowedAction[] {
  const actorId = stableId.character('liu-bei');
  {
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
  return [];
}

function hardActions(state: WorldState, actorId: CharacterId): AiWorldAllowedAction[] {
  if (actorId === 'liu-bei') return liuBeiHardActions(state);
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

function relevantEvents(
  state: WorldState,
  actor: WorldCharacterState,
): readonly WorldState['eventLog'][number][] {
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
  const previousActorEvent = [...relevantEvents(state, actor)]
    .reverse()
    .find((event) => event.actorId === characterId);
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
      '不得声称经历了visibleEvents尚未记录的拜访、会面、离开或结果，也不得预告固定拜访次数。',
      '不得替其他人物说话，也不得完成只属于其他人物的行动。',
      '玩家原话的说话者始终是玩家，不得把玩家的话、笑或行动归给刘备或其他人。',
      '不要提及系统、模型、吸引子、数值或未来必然事件。',
      ...(playerInput === undefined && previousActorEvent !== undefined
        ? [
            '玩家刚刚主动继续现场。本轮必须产生区别于自己上一事件的新进展，不得换一种说法重复同一决定、准备或动作；若已经说要启程且move可用，应实际移动到一个可达地点。',
          ]
        : []),
      ...(definition?.status === 'bridging'
        ? ['当前处境需要尽快形成符合人物动机且承接已有事实的行动。']
        : []),
    ],
    ...(playerInput === undefined ? {} : { playerInput }),
    repairOfRequestId: null,
  });
}
