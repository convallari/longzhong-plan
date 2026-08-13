import { ACT3_HISTORY_ATTRACTORS } from '@longzhong/chapter-content';
import {
  stableId,
  type AiWorldAllowedAction,
  type CharacterId,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';
import type { WorldOpportunity } from './world-opportunity';
import { advanceWorldClock } from './world-state-control';

function prerequisitesSatisfied(state: WorldState, attractorId: string): boolean {
  const definition = ACT3_HISTORY_ATTRACTORS.find((item) => item.attractorId === attractorId);
  if (definition === undefined) return false;
  return definition.prerequisiteAttractorIds.every(
    (prerequisiteId) =>
      state.attractors.find((item) => item.attractorId === prerequisiteId)?.status === 'satisfied',
  );
}

function currentAttractorOwner(state: WorldState): WorldCharacterState | undefined {
  if (
    state.attractors[0]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-cottage-boy'] === true
  ) {
    const boy = state.characterStates.find(
      (character) =>
        character.characterId === 'cottage-boy' &&
        character.present &&
        character.locationId === state.playerState.locationId,
    );
    if (boy !== undefined) return boy;
  }
  if (
    state.playerState.locationId === ACT3_WORLD_LOCATIONS.village &&
    state.facts['fact.act3.snow-objection-addressed'] !== true
  ) {
    const zhangFei = state.characterStates.find(
      (character) => character.characterId === 'zhang-fei' && character.present,
    );
    if (zhangFei !== undefined) return zhangFei;
  }
  if (
    state.facts['fact.act3.letter-written-by-liu-bei'] === true &&
    state.facts['fact.act3.letter-received-by-zhuge-jun'] !== true
  ) {
    const zhugeJun = state.characterStates.find(
      (character) =>
        character.characterId === 'zhuge-jun' &&
        character.present &&
        character.locationId === state.playerState.locationId,
    );
    if (zhugeJun !== undefined) return zhugeJun;
  }
  if (
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.second-visit-arrived'] === true
  ) {
    const zhugeJun = state.characterStates.find(
      (character) =>
        character.characterId === 'zhuge-jun' &&
        character.present &&
        character.locationId === state.playerState.locationId,
    );
    if (zhugeJun !== undefined) return zhugeJun;
  }
  const next = state.attractors.find((item) => item.status !== 'satisfied');
  const definition = ACT3_HISTORY_ATTRACTORS.find((item) => item.attractorId === next?.attractorId);
  return state.characterStates.find(
    (character) =>
      character.characterId === definition?.ownerCharacterId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
}

export function nextAct3WorldOpportunity(state: WorldState): WorldOpportunity | null {
  if (state.paused) return null;
  const pressured = state.attractors.find(
    (item) => item.status === 'bridging' && prerequisitesSatisfied(state, item.attractorId),
  );
  if (pressured !== undefined) {
    const owner = currentAttractorOwner(state);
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

function liuBeiHardActions(state: WorldState): AiWorldAllowedAction[] {
  const actorId = stableId.character('liu-bei');
  {
    const second = state.attractors[1];
    if (
      second?.status === 'satisfied' &&
      state.facts['fact.act3.letter-written-by-liu-bei'] !== true
    ) {
      return [
        {
          actionTag: 'world-action.act3.liu-bei-write-letter',
          kind: 'act',
          presentation: 'stage_direction',
          completion: 'required',
          description: '刘备本人借纸笔写下求贤书信',
          allowedLocationIds: [],
        },
      ];
    }
    if (
      state.attractors[2]?.status === 'satisfied' &&
      state.attractors[3]?.status !== 'satisfied' &&
      state.characterStates.find((item) => item.characterId === actorId)?.locationId !==
        ACT3_WORLD_LOCATIONS.cottage
    ) {
      return [
        {
          actionTag: 'world-action.act3.decide-third-visit',
          kind: 'speak',
          presentation: 'dialogue',
          completion: 'required',
          description:
            '刘备在回程明确作出择日第三次来访的决定；本轮必须把决定说完整，不得询问同行意见、等待答复或只表达打算。',
          allowedLocationIds: [],
        },
      ];
    }
  }
  return [];
}

export function act3HardActions(state: WorldState, actorId: CharacterId): AiWorldAllowedAction[] {
  if (actorId === 'liu-bei') return liuBeiHardActions(state);
  if (
    actorId === 'cottage-boy' &&
    state.attractors[0]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-cottage-boy'] === true
  ) {
    return [
      {
        actionTag: 'world-action.act3.confirm-first-visit-absence',
        kind: 'speak',
        presentation: 'dialogue',
        completion: 'required',
        description:
          '草庐童子亲自明确说明先生今早外出、行踪不定且归期未知；只说自己确知的家中情况，不替先生承诺。',
        allowedLocationIds: [],
      },
    ];
  }
  if (
    actorId === 'zhuge-jun' &&
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.second-visit-arrived'] === true
  ) {
    return [
      {
        actionTag: 'world-action.act3.confirm-second-visit-absence',
        kind: 'speak',
        presentation: 'dialogue',
        completion: 'required',
        description:
          '完成第二次未遇的可见结果：诸葛均亲自回应并明确说明家兄/诸葛亮此刻外出、不在或未归；这是与第一次无人应门不同的新现场，不得只寒暄或询问，也不替兄长作承诺。',
        allowedLocationIds: [],
      },
    ];
  }
  if (
    actorId === 'zhuge-jun' &&
    state.facts['fact.act3.letter-written-by-liu-bei'] === true &&
    state.facts['fact.act3.letter-received-by-zhuge-jun'] !== true
  ) {
    return [
      {
        actionTag: 'world-action.act3.zhuge-jun-receive-letter',
        kind: 'speak',
        presentation: 'dialogue',
        completion: 'required',
        description: '诸葛均当面接过刘备亲笔书信并答应转交',
        allowedLocationIds: [],
      },
    ];
  }
  return [];
}
