import { stableId, type ActId, type CharacterId } from '@longzhong/contracts';

export type HistoryAttractorStrength = 'hard' | 'elastic' | 'free';

export interface HistoryAttractorDefinition {
  readonly attractorId: string;
  readonly actId: ActId;
  readonly strength: HistoryAttractorStrength;
  readonly label: string;
  readonly earliestTimeMs: number;
  readonly targetTimeMs: number;
  readonly latestTimeMs: number;
  readonly prerequisiteAttractorIds: readonly string[];
  readonly ownerCharacterId: CharacterId | null;
  readonly invariantTags: readonly string[];
  readonly bridgeInstruction: string;
  readonly fixedDialogue?: never;
}

const attractor = (
  input: Omit<HistoryAttractorDefinition, 'strength' | 'actId' | 'ownerCharacterId'> & {
    readonly actId: string;
    readonly ownerCharacterId: string | null;
    readonly strength?: HistoryAttractorStrength;
  },
): HistoryAttractorDefinition => ({
  strength: 'hard',
  ...input,
  actId: stableId.act(input.actId),
  ownerCharacterId:
    input.ownerCharacterId === null ? null : stableId.character(input.ownerCharacterId),
});

export const SIX_ACT_HISTORY_ATTRACTORS: readonly HistoryAttractorDefinition[] = [
  attractor({
    attractorId: 'attractor.act1.xushu-recognizes-formation',
    actId: 'act1.xinye-trial',
    label: '徐庶识破八门金锁阵',
    earliestTimeMs: 0,
    targetTimeMs: 300_000,
    latestTimeMs: 600_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'xu-shu',
    invariantTags: ['xushu-owns-analysis'],
    bridgeInstruction: '让徐庶从现场证据逐步指出阵势结构，不使用预言式跳转。',
  }),
  attractor({
    attractorId: 'attractor.act1.zhaoyun-breaks-formation',
    actId: 'act1.xinye-trial',
    label: '赵云完成破阵',
    earliestTimeMs: 300_000,
    targetTimeMs: 720_000,
    latestTimeMs: 1_200_000,
    prerequisiteAttractorIds: ['attractor.act1.xushu-recognizes-formation'],
    ownerCharacterId: 'zhao-yun',
    invariantTags: ['zhaoyun-owns-combat', 'caoren-defeated'],
    bridgeInstruction: '通过传令、阵势变化和赵云判断把战场推至破阵条件。',
  }),
  attractor({
    attractorId: 'attractor.act2.xushu-leaves',
    actId: 'act2.xushu-departure',
    label: '徐庶因母赴许昌',
    earliestTimeMs: 0,
    targetTimeMs: 600_000,
    latestTimeMs: 1_200_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'xu-shu',
    invariantTags: ['forged-letter-arrives', 'xushu-chooses-filial-duty'],
    bridgeInstruction: '即使伪书被质疑，也让徐庶基于母亲风险和孝义作出可信选择。',
  }),
  attractor({
    attractorId: 'attractor.act2.xushu-recommends-kongming',
    actId: 'act2.xushu-departure',
    label: '徐庶回马荐诸葛',
    earliestTimeMs: 600_000,
    targetTimeMs: 900_000,
    latestTimeMs: 1_500_000,
    prerequisiteAttractorIds: ['attractor.act2.xushu-leaves'],
    ownerCharacterId: 'xu-shu',
    invariantTags: ['recommendation-does-not-recruit'],
    bridgeInstruction: '从徐庶对刘备处境的判断自然引出荐贤，不写成任务派发。',
  }),
  attractor({
    attractorId: 'attractor.act3.first-visit-absence',
    actId: 'act3.two-visits',
    label: '一顾不遇',
    earliestTimeMs: 60_000,
    targetTimeMs: 240_000,
    latestTimeMs: 420_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'liu-bei',
    invariantTags: ['kongming-absent', 'player-does-not-meet-kongming'],
    bridgeInstruction: '让准备、山路与当地点验自然汇聚到首次到访，并由可见证据确认孔明不在。',
  }),
  attractor({
    attractorId: 'attractor.act3.second-visit-absence',
    actId: 'act3.two-visits',
    label: '二顾不遇',
    earliestTimeMs: 420_000,
    targetTimeMs: 720_000,
    latestTimeMs: 960_000,
    prerequisiteAttractorIds: ['attractor.act3.first-visit-absence'],
    ownerCharacterId: 'liu-bei',
    invariantTags: ['kongming-absent', 'player-does-not-meet-kongming'],
    bridgeInstruction: '用回程、再次准备、风雪和人物分歧连接第二访，不直接复制第一次。',
  }),
  attractor({
    attractorId: 'attractor.act3.liu-bei-letter',
    actId: 'act3.two-visits',
    label: '刘备亲笔留书并交诸葛均',
    earliestTimeMs: 720_000,
    targetTimeMs: 840_000,
    latestTimeMs: 1_080_000,
    prerequisiteAttractorIds: ['attractor.act3.second-visit-absence'],
    ownerCharacterId: 'liu-bei',
    invariantTags: ['liu-bei-writes-letter', 'zhuge-jun-receives-letter', 'player-does-not-deliver-letter'],
    bridgeInstruction: '让刘备在确认二顾不遇后亲自借纸笔写信，再由诸葛均当面接收。',
  }),
  attractor({
    attractorId: 'attractor.act3.decide-third-visit',
    actId: 'act3.two-visits',
    label: '刘备决定择日三顾',
    earliestTimeMs: 840_000,
    targetTimeMs: 1_020_000,
    latestTimeMs: 1_260_000,
    prerequisiteAttractorIds: ['attractor.act3.liu-bei-letter'],
    ownerCharacterId: 'liu-bei',
    invariantTags: ['third-visit-not-yet-started'],
    bridgeInstruction: '通过回程讨论与刘备判断收束为择日再访，不提前进入第三顾。',
  }),
  attractor({
    attractorId: 'attractor.act4.kongming-serves',
    actId: 'act4.third-visit',
    label: '孔明自然醒来、私谈并出山',
    earliestTimeMs: 0,
    targetTimeMs: 900_000,
    latestTimeMs: 1_500_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'zhuge-liang',
    invariantTags: ['guanyu-restrains-zhangfei', 'liu-bei-private-counsel', 'player-remains-outside'],
    bridgeInstruction: '先解决外侧连续性，再由孔明自然醒来进入刘备私谈。',
  }),
  attractor({
    attractorId: 'attractor.act5.kongming-deploys-bowang',
    actId: 'act5.new-command',
    label: '孔明取得调度权并部署博望',
    earliestTimeMs: 0,
    targetTimeMs: 900_000,
    latestTimeMs: 1_800_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'zhuge-liang',
    invariantTags: ['xiahou-dun-attacks', 'generals-retain-agency'],
    bridgeInstruction: '以军情、权责和可执行命令解决磨合，而不是用剑印瞬间消除疑虑。',
  }),
  attractor({
    attractorId: 'attractor.act6.bowang-victory',
    actId: 'act6.bowang',
    label: '博望坡公开首胜',
    earliestTimeMs: 0,
    targetTimeMs: 900_000,
    latestTimeMs: 1_800_000,
    prerequisiteAttractorIds: [],
    ownerCharacterId: 'zhuge-liang',
    invariantTags: ['public-victory', 'named-generals-keep-credit'],
    bridgeInstruction: '维持诱敌、伏击与火攻的协同链，局部代价可变但公开胜果稳定。',
  }),
];

export const ACT3_HISTORY_ATTRACTORS = SIX_ACT_HISTORY_ATTRACTORS.filter(
  (item) => item.actId === 'act3.two-visits',
);
