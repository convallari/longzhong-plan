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
      '前一幕的军情已经留下结果，军中也开始依照你的表现重新判断你。胜负之外，人与人的牵挂并不会因此停下。',
      '许昌来信抵达新野。徐庶必须在主君、母亲与自己相信的道路之间作出选择。',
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
    ...XUSHU_FAREWELL,
    pageId: 'media-page.act3.xushu-recommendation',
    actId: 'act3.two-visits',
    role: 'act_intro',
    placement: { kind: 'act_entry' },
    caption: '徐庶已经离开；他回马留下的名字，把新野众人的目光引向隆中。',
    narrative: [
      '上一幕的离别已成事实，徐庶的判断和你在长亭前后的表现也已经留在众人心中。',
      '卧龙并非能够召来帐中的宾客。道路、礼数与等待，将先于相见考验这支求贤队伍。',
    ],
  },
  {
    pageId: 'media-page.act3.longzhong-clear',
    mediaId: 'art.act3.longzhong-clear',
    actId: 'act3.two-visits',
    role: 'story_illustration',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'scene_entry', sceneId: 'scene.act3.route-verification' },
    src: '/assets/art/lz_act03_longzhong_clear_v001.png',
    alt: '晴日隆中山路与草庐远景',
    caption: '初访卧龙岗，山路、田畴与草庐先于传闻进入眼前。',
    narrative: [
      '传闻只指明了方向。真正抵达之前，道路、沿途人物和每一次核验都可能改变队伍对隆中的理解。',
    ],
    objectPosition: '50% 50%',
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
    pageId: 'media-page.act4.longzhong-clear',
    mediaId: 'art.act3.longzhong-clear',
    actId: 'act4.third-visit',
    role: 'act_intro',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'act_entry' },
    src: '/assets/art/lz_act03_longzhong_clear_v001.png',
    alt: '第三访抵达时的晴日隆中山路与草庐远景',
    caption: '第三次来到卧龙岗，前两访的经验已经成为这一次礼数的一部分。',
    narrative: [
      '两次空回没有抹去已经发生的言行。人物对等待、礼数和你的判断，都将带进第三次上山。',
      '这一次，刘备要亲自完成求贤最关键的一步；你的职责仍在门外真实发生。',
    ],
    objectPosition: '50% 50%',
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
      '求贤已经有了结果，但出山并不等于所有人立刻信服。前四幕积累的关系与判断，将在军中重新接受检验。',
      '敌情正在迫近。孔明需要把谋略变成可以执行的军令，你也必须在自己的职责内证明协同不是一句空话。',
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
    pageId: 'media-page.act6.bowang-march',
    mediaId: 'art.act6.bowang.environment',
    actId: 'act6.bowang',
    role: 'act_intro',
    kind: 'placeholder',
    layout: 'wide-10-3',
    placement: { kind: 'act_entry' },
    alt: '博望坡战前林道、芦苇与伏击空间的场景位置',
    caption: '军令已经下达，真正的结果将由每个环节能否按时兑现共同形成。',
    narrative: [
      '众将已经领命，前一幕形成的准备与疑虑都被带到博望坡。公开胜果属于军师与名将，局部代价却仍未决定。',
      '秋风、林道、芦苇和信号把各处职责连成同一场战事。你只能守住自己真正承担的那一环。',
    ],
    brief: '林道渐窄，芦苇随风；伏击、退路与引火位置在暮色中彼此牵连。',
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
