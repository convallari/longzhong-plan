import type { Act3WorldSessionSnapshot } from './act3-world-session-types';

export function worldBusyLabel(stage: Act3WorldSessionSnapshot['busyStage']): string {
  switch (stage) {
    case 'minigame':
      return '局部战局进行中';
    case 'arbitrating':
      return '正在确认谁会回应…';
    case 'reacting':
      return '人物正在回应你…';
    case 'autonomous':
      return '在场人物正在处理眼前的事…';
    case 'advancing':
      return '眼前的现场正在展开…';
    default:
      return '现场正在落笔…';
  }
}
