import type { WorldState } from '@longzhong/contracts';

export function objectiveLabel(state: WorldState): string {
  if (state.facts['fact.act3.third-visit-decided'] === true) return '择日第三顾';
  const locationId = state.playerState.locationId;
  if (state.attractors[2]?.status === 'satisfied') {
    if (
      locationId === 'location.act3.return-road' &&
      state.facts['fact.act3.encountered-huang-chengyan'] !== true
    ) {
      return '辨明踏雪而来的老者';
    }
    return '由刘备决定是否第三顾';
  }
  if (state.attractors[1]?.status === 'satisfied') {
    return state.facts['fact.act3.letter-written-by-liu-bei'] === true
      ? '请诸葛均转交书信'
      : '由刘备亲笔留书';
  }
  if (state.attractors[0]?.status === 'satisfied') return betweenVisitsObjective(state);
  if (locationId === 'location.act3.xinye-residence') return '确定第一次求访的行装与安排';
  if (
    locationId === 'location.act3.longzhong-foothill' &&
    state.facts['fact.act3.encountered-longzhong-farmer'] !== true
  ) {
    return '向岗下农人问清草庐方向';
  }
  if (locationId === 'location.act3.longzhong-foothill') return '循农人所指前往草庐';
  if (
    locationId === 'location.act3.cottage-exterior' &&
    state.facts['fact.act3.encountered-cottage-boy'] !== true
  ) {
    return '叩门并向童子询问孔明行踪';
  }
  return '完成第一次求访';
}

function betweenVisitsObjective(state: WorldState): string {
  const locationId = state.playerState.locationId;
  if (state.facts['fact.act3.returned-after-first-visit'] !== true) return '踏上第一次求访的归途';
  if (
    locationId === 'location.act3.return-road' &&
    state.facts['fact.act3.encountered-cui-zhouping'] !== true
  ) {
    return '辨明迎面而来的布衣士人';
  }
  if (
    locationId === 'location.act3.xinye-residence' &&
    state.facts['fact.act3.second-visit-prepared'] !== true
  ) {
    return '复核第二次求访的准备';
  }
  if (
    locationId === 'location.act3.longzhong-village' &&
    state.facts['fact.act3.snow-objection-addressed'] !== true
  ) {
    return '处理风雪途中的分歧';
  }
  if (
    locationId === 'location.act3.longzhong-village' &&
    state.facts['fact.act3.encountered-shi-meng'] !== true
  ) {
    return '辨明店中两位士人的身份';
  }
  if (
    locationId === 'location.act3.cottage-exterior' &&
    state.facts['fact.act3.encountered-zhuge-jun'] !== true
  ) {
    return '向堂上少年询问孔明行踪';
  }
  return '完成第二次求访';
}

export function dutyLabel(state: WorldState): string {
  const labels: Readonly<Record<string, string>> = {
    'location.act3.xinye-residence': '核对礼单、行装与马匹，照应刘备出行',
    'location.act3.longzhong-road': '照应路途与随行秩序',
    'location.act3.longzhong-foothill': '随行辨路，照应队伍秩序',
    'location.act3.cottage-exterior': '守住柴门前秩序，照应随从',
    'location.act3.longzhong-village': '看护风雪中的人马与行装',
    'location.act3.return-road': '收拢归途队伍，留意路遇人物',
  };
  return labels[state.playerState.locationId] ?? '履行随行亲卫职责';
}
