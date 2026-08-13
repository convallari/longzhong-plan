import {
  stableId,
  type AiWorldAllowedAction,
  type CharacterId,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';

function action(
  actionTag: string,
  description: string,
  establishCharacterIds: readonly CharacterId[],
  requiredFollowupCharacterIds: readonly CharacterId[],
  interactionObligationKind: 'answer' | 'decide' | 'respond' = 'answer',
): AiWorldAllowedAction {
  return {
    actionTag,
    kind: 'speak',
    presentation: 'dialogue',
    completion: 'open',
    description,
    allowedLocationIds: [],
    establishCharacterIds,
    requiredFollowupCharacterIds,
    interactionObligationKind,
  };
}

function firstVisitOpenSceneAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.foothill &&
    state.attractors[0]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-longzhong-farmer'] !== true
  ) {
    return action(
      'world-action.act3.encounter-longzhong-farmer',
      '在卧龙岗下先写出听见农人歌声、看见农人正在田间，再由刘备向这名已经进入眼前的农人询问卧龙居处；不得在建立相遇前假定对方已经同行。',
      [stableId.character('longzhong-farmer')],
      [stableId.character('longzhong-farmer')],
    );
  }
  return null;
}

function betweenVisitsOpenSceneAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.cottage &&
    state.attractors[0]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-cottage-boy'] !== true
  ) {
    return action(
      'world-action.act3.encounter-cottage-boy',
      '一顾抵达草庐后，先写出刘备叩门、草庐童子开门出现在眼前，再由刘备向童子询问卧龙先生；只建立童子在场，必须交给童子本人说明先生外出，不得由刘备代答。',
      [stableId.character('cottage-boy')],
      [stableId.character('cottage-boy')],
    );
  }
  return null;
}

function returnAndPreparationOpenSceneAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.returnRoad &&
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-cui-zhouping'] !== true
  ) {
    return action(
      'world-action.act3.encounter-cui-zhouping',
      '一顾归途中先写出一名布衣士人从山僻小路迎面而来，再由刘备误认、询问并得知可以交谈；此人由本轮建立为崔州平，交给他本人回答，不替他预说治乱观点。',
      [stableId.character('cui-zhouping')],
      [stableId.character('cui-zhouping')],
    );
  }
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.xinye &&
    state.facts['fact.act3.returned-after-first-visit'] === true &&
    state.facts['fact.act3.second-visit-prepared'] !== true
  ) {
    return action(
      'world-action.act3.prepare-second-visit',
      '写出一顾后已经回到新野并过了数日，探听到卧龙已回；刘备亲自命人备马再访。张飞对“何必兄长亲往”有明确反应机会，但刘备的决定权不交给他。',
      [],
      [stableId.character('zhang-fei')],
      'respond',
    );
  }
  if (
    actor.locationId === ACT3_WORLD_LOCATIONS.village &&
    actor.characterId === 'zhang-fei' &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.snow-objection-addressed'] !== true
  ) {
    return action(
      'world-action.act3.raise-snow-objection',
      '风雪途中由张飞本人明确劝兄长暂且回去，理由落在天寒路滑与不应让兄长受苦；不能替刘备作决定，必须交给刘备本人回应是否继续。',
      [],
      [stableId.character('liu-bei')],
      'decide',
    );
  }
  return null;
}

function secondVisitOpenSceneAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  if (
    actor.locationId === ACT3_WORLD_LOCATIONS.village &&
    actor.characterId === 'liu-bei' &&
    state.facts['fact.act3.snow-objection-addressed'] === true &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-shi-meng'] !== true
  ) {
    return action(
      'world-action.act3.encounter-shi-meng',
      '风雪再访途中先写出路旁店中两名士人对饮作歌，刘备进入店中询问谁是卧龙；本轮建立石广元与孟公威在眼前，由石广元代表说明二人身份，不能把二人提前写成随行者。',
      [stableId.character('shi-guangyuan'), stableId.character('meng-gongwei')],
      [stableId.character('shi-guangyuan')],
    );
  }
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.cottage &&
    state.facts['fact.act3.second-visit-arrived'] === true &&
    state.attractors[1]?.status !== 'satisfied' &&
    state.facts['fact.act3.encountered-zhuge-jun'] !== true
  ) {
    return action(
      'world-action.act3.encounter-zhuge-jun',
      '二顾草庐时先写出堂上少年应声相见，刘备表明来意并询问卧龙是否在家；本轮只建立诸葛均在眼前，必须交给诸葛均本人回答，不能由刘备替他说家兄不在。',
      [stableId.character('zhuge-jun')],
      [stableId.character('zhuge-jun')],
    );
  }
  if (
    actor.characterId === 'liu-bei' &&
    actor.locationId === ACT3_WORLD_LOCATIONS.returnRoad &&
    state.facts['fact.act3.letter-received-by-zhuge-jun'] === true &&
    state.facts['fact.act3.encountered-huang-chengyan'] !== true
  ) {
    return action(
      'world-action.act3.encounter-huang-chengyan',
      '二顾离开草庐时先写出一位骑驴老者踏雪过桥、吟咏而来，刘备误认后施礼询问；本轮建立黄承彦在眼前并交给他本人说明身份，不能在出现前向他问话。',
      [stableId.character('huang-chengyan')],
      [stableId.character('huang-chengyan')],
    );
  }
  return null;
}

/** Original-novel encounters that open a bounded player-facing scene without becoming hard history. */
export function act3OpenSceneAction(
  state: WorldState,
  actor: WorldCharacterState,
): AiWorldAllowedAction | null {
  return (
    firstVisitOpenSceneAction(state, actor) ??
    betweenVisitsOpenSceneAction(state, actor) ??
    returnAndPreparationOpenSceneAction(state, actor) ??
    secondVisitOpenSceneAction(state, actor)
  );
}
