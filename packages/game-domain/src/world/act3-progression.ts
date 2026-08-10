import type { AiWorldAllowedAction, WorldCharacterState, WorldState } from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';

export const ACT3_ADVANCE_STORY_ACTION = 'world-action.act3.advance-story';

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

export function act3StoryProgressionDestination(
  state: WorldState,
  actor: WorldCharacterState,
): string | null {
  if (actor.characterId !== 'liu-bei') return null;
  if (state.attractors[0]?.status !== 'satisfied') {
    return actor.locationId === ACT3_WORLD_LOCATIONS.cottage ? null : ACT3_WORLD_LOCATIONS.cottage;
  }
  if (state.attractors[1]?.status !== 'satisfied') {
    if (state.facts['fact.act3.returned-after-first-visit'] !== true) {
      return ACT3_WORLD_LOCATIONS.returnRoad;
    }
    return state.facts['fact.act3.second-visit-arrived'] === true
      ? null
      : ACT3_WORLD_LOCATIONS.cottage;
  }
  if (
    state.attractors[2]?.status === 'satisfied' &&
    state.attractors[3]?.status !== 'satisfied' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.cottage
  ) {
    return ACT3_WORLD_LOCATIONS.returnRoad;
  }
  return null;
}

function storyAdvanceAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  const destination = act3StoryProgressionDestination(state, actor);
  if (destination === null) return null;
  const location = state.locations.find((candidate) => candidate.locationId === destination);
  if (location === undefined) return null;
  const stageInstruction =
    destination === ACT3_WORLD_LOCATIONS.cottage
      ? state.attractors[0]?.status === 'satisfied'
        ? '这是第二次拜访的抵达：写出两次来访之间的间隔后再次来到草庐外，不得重复第一次离开草庐或只写归途。'
        : '这是第一次拜访的抵达：写出必要路途后已经来到草庐外，不得停在出门或赶路途中。'
      : destination === ACT3_WORLD_LOCATIONS.returnRoad
        ? '这是离开草庐后的收束：写出人物如何踏上归途并形成新的判断，不得仍停留在草庐门前。'
        : '';
  return {
    actionTag: ACT3_ADVANCE_STORY_ACTION,
    kind: 'act',
    description: `把当前剧情一次推进到下一个有意义的现场“${location.label}”：${location.description}。${stageInstruction}用完整桥接概述必要路途或间隔，不得把普通赶路拆成多轮，也不得只说“继续往前走”。`,
    allowedLocationIds: [],
  };
}

export function act3StoryProgressionAction(
  state: WorldState,
  actor: WorldCharacterState,
  hasPlayerInput: boolean,
  hasPreviousActorEvent: boolean,
): AiWorldAllowedAction | null {
  return !hasPlayerInput && hasPreviousActorEvent ? storyAdvanceAction(state, actor) : null;
}

export function genericAct3Actions(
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
    ...(hasPlayerInput && canLeadMovement
      ? [
          {
            actionTag: 'world-action.act3.move',
            kind: 'move' as const,
            description: '只在玩家明确提出移动、回返或探访相邻地点时执行',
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
