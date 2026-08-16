export type CampaignMediaLayout = 'wide-10-3' | 'portrait-2-3' | 'strategy-map';

export type CampaignMediaPlacement =
  | { readonly kind: 'act_entry' }
  | { readonly kind: 'scene_entry'; readonly sceneId: string }
  | { readonly kind: 'attractor'; readonly attractorId: string };

interface CampaignMediaBase {
  readonly pageId: string;
  readonly mediaId: string;
  readonly actId: string;
  readonly layout: CampaignMediaLayout;
  readonly placement: CampaignMediaPlacement;
  readonly alt: string;
  readonly caption: string;
}

export type CampaignMediaDefinition =
  | (CampaignMediaBase & {
      readonly kind: 'image';
      readonly src: string;
      readonly objectPosition: string;
    })
  | (CampaignMediaBase & {
      readonly kind: 'strategy_map';
    });

const NEWYE_ESTABLISHING = {
  mediaId: 'art.chapter.newye.establishing',
  kind: 'image' as const,
  src: '/assets/art/lz_act00_newye_establishing_v001.png',
  alt: '明亮的新野城郭、田畴与刘备军营地',
  caption: '新野是六幕故事的起点，也是军中职责与人物判断开始累积的地方。',
  objectPosition: '50% 50%',
  layout: 'wide-10-3' as const,
};

export const SIX_ACT_CAMPAIGN_MEDIA: readonly CampaignMediaDefinition[] = [
  {
    ...NEWYE_ESTABLISHING,
    pageId: 'media-page.act1.newye-establishing',
    actId: 'act1.xinye-trial',
    placement: { kind: 'act_entry' },
  },
  {
    pageId: 'media-page.act1.zhaoyun-break-formation',
    mediaId: 'art.act1.zhaoyun-break-formation',
    actId: 'act1.xinye-trial',
    kind: 'image',
    layout: 'wide-10-3',
    placement: {
      kind: 'attractor',
      attractorId: 'attractor.act1.zhaoyun-breaks-formation',
    },
    src: '/assets/art/lz_act01_zhaoyun_break_formation_v001.png',
    alt: '赵云依令从关键阵门突入，曹军阵势开始崩解',
    caption: '徐庶识阵、赵云破阵；亲卫的协助不夺取军师与主将的功劳。',
    objectPosition: '50% 48%',
  },
  {
    pageId: 'media-page.act2.xushu-farewell',
    mediaId: 'art.act2.xushu-farewell',
    actId: 'act2.xushu-departure',
    kind: 'image',
    layout: 'portrait-2-3',
    placement: {
      kind: 'attractor',
      attractorId: 'attractor.act2.xushu-recommends-kongming',
    },
    src: '/assets/art/lz_act02_xushu_farewell_v001.png',
    alt: '徐庶离营辞别，刘备与军士立在岔路旁',
    caption: '徐庶终须离去；送别时的分寸、托付与守诺仍会被人记得。',
    objectPosition: '50% 48%',
  },
  {
    pageId: 'media-page.act3.longzhong-clear',
    mediaId: 'art.act3.longzhong-clear',
    actId: 'act3.two-visits',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'scene_entry', sceneId: 'scene.act3.route-verification' },
    src: '/assets/art/lz_act03_longzhong_clear_v001.png',
    alt: '晴日隆中山路与草庐远景',
    caption: '初访卧龙岗，山路、田畴与草庐先于传闻进入眼前。',
    objectPosition: '50% 50%',
  },
  {
    pageId: 'media-page.act3.longzhong-snow',
    mediaId: 'art.act3.longzhong-snow',
    actId: 'act3.two-visits',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'scene_entry', sceneId: 'scene.act3.second-visit-snow' },
    src: '/assets/art/lz_act03_longzhong_snow_v001.png',
    alt: '风雪中的隆中山路与访贤队伍',
    caption: '二顾风雪，天气改变行程与争执，却不替任何人决定是否继续求访。',
    objectPosition: '50% 52%',
  },
  {
    pageId: 'media-page.act4.longzhong-clear',
    mediaId: 'art.act3.longzhong-clear',
    actId: 'act4.third-visit',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'act_entry' },
    src: '/assets/art/lz_act03_longzhong_clear_v001.png',
    alt: '第三访抵达时的晴日隆中山路与草庐远景',
    caption: '第三次来到卧龙岗，前两访的经验已经成为这一次礼数的一部分。',
    objectPosition: '50% 50%',
  },
  {
    pageId: 'media-page.act4.zhuge-departure',
    mediaId: 'art.act4.zhuge-departure',
    actId: 'act4.third-visit',
    kind: 'image',
    layout: 'portrait-2-3',
    placement: { kind: 'attractor', attractorId: 'attractor.act4.kongming-serves' },
    src: '/assets/art/lz_act04_zhuge_departure_v001.png',
    alt: '诸葛亮收拾琴书，与刘备一行离开隆中',
    caption: '孔明出山归于刘备求贤与孔明自己的决断。',
    objectPosition: '50% 48%',
  },
  {
    ...NEWYE_ESTABLISHING,
    pageId: 'media-page.act5.newye-return',
    actId: 'act5.new-command',
    placement: { kind: 'act_entry' },
    caption: '孔明随刘备回到新野；熟悉的城郭即将进入新的军令秩序。',
  },
  {
    pageId: 'media-page.act5.bowang-preparation',
    mediaId: 'map.act5.bowang-preparation',
    actId: 'act5.new-command',
    kind: 'strategy_map',
    layout: 'strategy-map',
    placement: { kind: 'scene_entry', sceneId: 'scene.act5.inspect-field' },
    alt: '博望坡部署关系示意图',
    caption: '军令、敌情、诱敌、伏击、引火与撤路在同一职责图上相互牵连。',
  },
  {
    pageId: 'media-page.act6.bowang-public-victory',
    mediaId: 'art.act6.bowang-public-victory',
    actId: 'act6.bowang',
    kind: 'image',
    layout: 'wide-10-3',
    placement: { kind: 'attractor', attractorId: 'attractor.act6.bowang-victory' },
    src: '/assets/art/lz_act06_bowang_public_victory_v001.png',
    alt: '金色暮景中博望火起，刘备军公开取得首胜',
    caption: '诱敌、伏击与火攻协同完成；公开首胜归于孔明和执行军令的名将。',
    objectPosition: '50% 45%',
  },
];

export function campaignMediaForAct(actId: string): readonly CampaignMediaDefinition[] {
  return SIX_ACT_CAMPAIGN_MEDIA.filter((item) => item.actId === actId);
}
