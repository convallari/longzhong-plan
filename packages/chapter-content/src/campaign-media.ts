export type CampaignMediaLayout = 'wide-10-3' | 'portrait-2-3' | 'strategy-map';

export type CampaignMediaRole = 'act_intro' | 'story_illustration';

export type CampaignMediaPlacement =
  | { readonly kind: 'act_entry' }
  | { readonly kind: 'scene_entry'; readonly sceneId: string }
  | { readonly kind: 'attractor'; readonly attractorId: string };

interface CampaignMediaBase {
  readonly pageId: string;
  readonly mediaId: string;
  readonly actId: string;
  readonly role: CampaignMediaRole;
  readonly layout: CampaignMediaLayout;
  readonly placement: CampaignMediaPlacement;
  readonly alt: string;
  readonly caption: string;
  readonly narrative: readonly string[];
}

export type CampaignMediaDefinition =
  | (CampaignMediaBase & {
      readonly kind: 'image';
      readonly src: string;
      readonly objectPosition: string;
    })
  | (CampaignMediaBase & {
      readonly kind: 'placeholder';
      readonly brief: string;
    })
  | (CampaignMediaBase & {
      readonly kind: 'strategy_map';
    });

const NEWYE_ESTABLISHING = {
  mediaId: 'art.chapter.newye.establishing',
  kind: 'image' as const,
  src: '/assets/art/lz_act00_newye_establishing_v001.png',
  alt: '明亮的新野城郭、田畴与刘备军营地',
  objectPosition: '50% 50%',
  layout: 'wide-10-3' as const,
};

const XUSHU_FAREWELL = {
  mediaId: 'art.act2.xushu-farewell',
  kind: 'image' as const,
  src: '/assets/art/lz_act02_xushu_farewell_v001.png',
  alt: '徐庶离营辞别，刘备与军士立在岔路旁',
  objectPosition: '50% 48%',
  layout: 'portrait-2-3' as const,
};

const LONGZHONG_CLEAR = {
  mediaId: 'art.act3.longzhong-clear',
  kind: 'image' as const,
  src: '/assets/art/lz_act03_longzhong_clear_v001.png',
  alt: '晴日隆中山路与草庐远景',
  objectPosition: '50% 50%',
  layout: 'wide-10-3' as const,
};

export const SIX_ACT_CAMPAIGN_MEDIA: readonly CampaignMediaDefinition[] = [
  {
    ...NEWYE_ESTABLISHING,
    pageId: 'media-page.act1.newye-establishing',
    actId: 'act1.xinye-trial',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    caption: '新野是六幕故事的起点，也是军中职责与人物判断开始累积的地方。',
    narrative: [
      '刘备屯驻新野，兵少地狭，却仍在乱世中收拢人心。曹军的锋芒已经逼近，这座小城很快就要经受第一次试探。',
      '你以亲卫身份随行，来历无人知晓。能否让自己的观察和行动成为可靠依据，要从眼前这场军情开始。',
    ],
  },
  {
    pageId: 'media-page.act1.bamen-formation',
    mediaId: 'art.act1.bamen-formation',
    actId: 'act1.xinye-trial',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: {
      kind: 'scene_entry',
      sceneId: 'scene.act1.verify-formation',
    },
    src: '/assets/art/lz_act01_bamen_formation_v001.png',
    alt: '曹军八面营垒相互扣合，轻兵、小旗与中央主阵层次分明',
    caption: '阵形闭合如环，细部正在变动；眼下更重要的是先把所见核实清楚。',
    narrative: [
      '曹军阵脚严整，八面营垒彼此照应。轻兵与小旗偶有调动，中央主阵、车辙与营门却没有跟着变化。',
      '这只是可供核验的现场，不等于已经找到破阵办法。',
    ],
    objectPosition: '50% 50%',
  },
  {
    pageId: 'media-page.act1.zhaoyun-break-formation',
    mediaId: 'art.act1.zhaoyun-break-formation',
    actId: 'act1.xinye-trial',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: {
      kind: 'attractor',
      attractorId: 'attractor.act1.zhaoyun-breaks-formation',
    },
    src: '/assets/art/lz_act01_zhaoyun_break_formation_v001.png',
    alt: '赵云依令从关键阵门突入，曹军阵势开始崩解',
    caption: '徐庶识阵、赵云破阵；亲卫的协助不夺取军师与主将的功劳。',
    narrative: [
      '阵门已经辨明，真正的冲锋仍由赵云完成。你留下的核验与传令，将决定破阵过程付出怎样的代价。',
    ],
    objectPosition: '50% 48%',
  },
  {
    ...NEWYE_ESTABLISHING,
    pageId: 'media-page.act2.newye-after-trial',
    actId: 'act2.xushu-departure',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    caption: '战阵暂歇，新野重新显出日常模样；一封来信却将改变军中的去留。',
    narrative: [
      '许昌来信抵达新野。战阵暂歇，军中的日常却被这封信突然打断。',
      '徐庶必须在主君、母亲与自己相信的道路之间作出选择。',
    ],
  },
  {
    ...XUSHU_FAREWELL,
    pageId: 'media-page.act2.xushu-farewell',
    actId: 'act2.xushu-departure',
    role: 'story_illustration',
    placement: {
      kind: 'attractor',
      attractorId: 'attractor.act2.xushu-recommends-kongming',
    },
    caption: '徐庶终须离去；送别时的分寸、托付与守诺仍会被人记得。',
    narrative: [
      '长亭之外，离别已经无法挽回。留下来的不是另一条捷径，而是一位必须由刘备亲自去求的贤者。',
    ],
  },
  {
    ...LONGZHONG_CLEAR,
    pageId: 'media-page.act3.longzhong-clear',
    actId: 'act3.two-visits',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    caption: '徐庶留下的名字把众人的目光引向隆中；真正的山路与草庐已经进入眼前。',
    narrative: [
      '隆中山路与草庐已经进入眼前，众人将第一次真正踏上访贤之路。',
      '卧龙并非能够召来帐中的宾客。道路、礼数与等待，将先于相见考验这支队伍。',
    ],
  },
  {
    pageId: 'media-page.act3.longzhong-snow',
    mediaId: 'art.act3.longzhong-snow',
    actId: 'act3.two-visits',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'scene_entry', sceneId: 'scene.act3.second-visit-snow' },
    src: '/assets/art/lz_act03_longzhong_snow_v001.png',
    alt: '风雪中的隆中山路与访贤队伍',
    caption: '二顾风雪，天气改变行程与争执，却不替任何人决定是否继续求访。',
    narrative: [
      '风雪把礼数、耐性和随行职责都推到眼前。是否继续由刘备决定，而你需要让这段路不因疏忽失去分寸。',
    ],
    objectPosition: '50% 52%',
  },
  {
    ...LONGZHONG_CLEAR,
    pageId: 'media-page.act4.longzhong-clear',
    actId: 'act4.third-visit',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    alt: '第三访抵达时的晴日隆中山路与草庐远景',
    caption: '第三次来到卧龙岗，前两访的经验已经成为这一次礼数的一部分。',
    narrative: [
      '刘备已经决定第三次上山，这一次要亲自完成求贤最关键的一步。',
      '草庐门内能否相见仍未可知；你的职责则继续在门外真实发生。',
    ],
  },
  {
    pageId: 'media-page.act4.zhuge-departure',
    mediaId: 'art.act4.zhuge-departure',
    actId: 'act4.third-visit',
    role: 'story_illustration',
    kind: 'image',
    layout: 'portrait-2-3',
    placement: { kind: 'attractor', attractorId: 'attractor.act4.kongming-serves' },
    src: '/assets/art/lz_act04_zhuge_departure_v001.png',
    alt: '诸葛亮收拾琴书，与刘备一行离开隆中',
    caption: '孔明出山归于刘备求贤与孔明自己的决断。',
    narrative: ['草庐中的决定已经作出。山野生活并未被抹去，它将随琴书与行装一起进入新野。'],
    objectPosition: '50% 48%',
  },
  {
    ...NEWYE_ESTABLISHING,
    pageId: 'media-page.act5.newye-return',
    actId: 'act5.new-command',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    caption: '孔明随刘备回到新野；熟悉的城郭即将进入新的军令秩序。',
    narrative: [
      '孔明已经进入新野军议，但出山并不等于所有人立刻信服。',
      '敌情正在迫近。谋略必须变成可以理解、复述和执行的军令。',
    ],
  },
  {
    pageId: 'media-page.act5.bowang-preparation',
    mediaId: 'map.act5.bowang-preparation',
    actId: 'act5.new-command',
    role: 'story_illustration',
    kind: 'strategy_map',
    layout: 'strategy-map',
    placement: { kind: 'scene_entry', sceneId: 'scene.act5.inspect-field' },
    alt: '博望坡部署关系示意图',
    caption: '军令、敌情、诱敌、伏击、引火与撤路在同一职责图上相互牵连。',
    narrative: [
      '每一项命令都需要有人理解、复述和执行。图上相连的不是答案，而是任何一个疏漏都会传到别处的职责关系。',
    ],
  },
  {
    pageId: 'media-page.act5.bowang-deployment',
    mediaId: 'art.act5.bowang-deployment',
    actId: 'act5.new-command',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: {
      kind: 'attractor',
      attractorId: 'attractor.act5.kongming-deploys-bowang',
    },
    src: '/assets/art/lz_act05_bowang_deployment_v001.png',
    alt: '博望坡战前部署俯瞰：主路诱敌队、两翼伏兵、信号位、引火物与撤路彼此照应',
    caption: '军令已经落到地形与人手：诱敌、伏击、引火、信号与撤路各有承接。',
    narrative: [
      '博望部署已经成形，但阵图只说明职责如何相接；引火物、风向、信号和撤路仍要在出战前逐项核验。',
      '真正的战果尚未发生，任何一处失真都可能把风险传给别处。',
    ],
    objectPosition: '50% 50%',
  },
  {
    pageId: 'media-page.act6.bowang-march',
    mediaId: 'art.act6.bowang.environment',
    actId: 'act6.bowang',
    role: 'act_intro',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'act_entry' },
    src: '/assets/art/lz_act06_bowang_environment_v001.png',
    alt: '博望坡战前林道、芦苇与伏击空间的场景位置',
    caption: '军令已经下达，真正的结果将由每个环节能否按时兑现共同形成。',
    narrative: [
      '博望坡的秋风、林道、芦苇和信号，已经把各处职责连成同一场战事。',
      '公开胜果属于军师与名将；你只能守住自己真正承担的一环，而局部代价仍未决定。',
    ],
    objectPosition: '50% 50%',
  },
  {
    pageId: 'media-page.act6.bowang-public-victory',
    mediaId: 'art.act6.bowang-public-victory',
    actId: 'act6.bowang',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'attractor', attractorId: 'attractor.act6.bowang-victory' },
    src: '/assets/art/lz_act06_bowang_public_victory_v001.png',
    alt: '金色暮景中博望火起，刘备军公开取得首胜',
    caption: '诱敌、伏击与火攻协同完成；公开首胜归于孔明和执行军令的名将。',
    narrative: [
      '博望首胜已经成为后世所记。你的职责完成到何种程度、付出什么代价，则由本次亲历留下另一层记录。',
    ],
    objectPosition: '50% 45%',
  },
];

export function campaignMediaForAct(actId: string): readonly CampaignMediaDefinition[] {
  return SIX_ACT_CAMPAIGN_MEDIA.filter((item) => item.actId === actId);
}
