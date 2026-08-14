export type CampaignMediaDefinition =
  | {
      readonly mediaId: string;
      readonly kind: 'image';
      readonly src: string;
      readonly alt: string;
      readonly caption: string;
      readonly objectPosition: string;
    }
  | {
      readonly mediaId: string;
      readonly kind: 'strategy_map';
      readonly alt: string;
      readonly caption: string;
    };

const MEDIA: Readonly<Record<string, readonly CampaignMediaDefinition[]>> = {
  'act1.xinye-trial': [
    {
      mediaId: 'art.act1.zhaoyun-break-formation',
      kind: 'image',
      src: '/assets/art/lz_act01_zhaoyun_break_formation_v001.png',
      alt: '赵云依令突入阵门，亲卫在外侧维持接应',
      caption: '赵云破阵主功不移；亲卫的支援是否可靠，会留下另一笔记录。',
      objectPosition: '50% 48%',
    },
  ],
  'act2.xushu-departure': [
    {
      mediaId: 'art.act2.xushu-farewell',
      kind: 'image',
      src: '/assets/art/lz_act02_xushu_farewell_v001.png',
      alt: '徐庶离营辞别，刘备与军士立在岔路旁',
      caption: '徐庶离开不可改变；送别过程与守诺仍会被人记得。',
      objectPosition: '50% 48%',
    },
  ],
  'act3.two-visits': [
    {
      mediaId: 'art.act3.longzhong-clear',
      kind: 'image',
      src: '/assets/art/lz_act03_longzhong_clear_v001.png',
      alt: '晴日隆中山路与草庐远景',
      caption: '初访空山，礼数、核验和知识边界都比捷径更长久。',
      objectPosition: '50% 50%',
    },
    {
      mediaId: 'art.act3.longzhong-snow',
      kind: 'image',
      src: '/assets/art/lz_act03_longzhong_snow_v001.png',
      alt: '风雪中的隆中山路与访贤队伍',
      caption: '二顾风雪，留下的不是见过孔明，而是求访的礼数与准备。',
      objectPosition: '50% 52%',
    },
  ],
  'act4.third-visit': [
    {
      mediaId: 'art.act4.zhuge-departure',
      kind: 'image',
      src: '/assets/art/lz_act04_zhuge_departure_v001.png',
      alt: '诸葛亮出山，与刘备一行离开隆中',
      caption: '孔明出山归于刘备求贤与孔明决断；亲卫承担外侧秩序与知识边界。',
      objectPosition: '50% 48%',
    },
  ],
  'act5.new-command': [
    {
      mediaId: 'map.act5.bowang-preparation',
      kind: 'strategy_map',
      alt: '博望坡部署示意图',
      caption: '军令、风向、引火物、撤路与备用信号在职责图上相互牵连。',
    },
  ],
  'act6.bowang': [
    {
      mediaId: 'art.act6.bowang-public-victory',
      kind: 'image',
      src: '/assets/art/lz_act06_bowang_public_victory_v001.png',
      alt: '金色暮景中博望火起，刘备军公开取得首胜',
      caption: '公开首胜归于孔明和名将；亲卫的局部职责另行如实结算。',
      objectPosition: '50% 45%',
    },
  ],
};

export function campaignMediaFor(
  actId: string,
  sceneIndex: number,
): CampaignMediaDefinition | null {
  const media = MEDIA[actId];
  if (media === undefined || media.length === 0) return null;
  const sceneSpan = Math.max(1, Math.ceil(6 / media.length));
  if (media.length > 1)
    return media[Math.min(media.length - 1, Math.floor(sceneIndex / sceneSpan))]!;
  return media[0]!;
}
