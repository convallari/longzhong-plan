export interface CampaignOriginalTextDefinition {
  readonly originalTextId: string;
  readonly actId: string;
  readonly unlockAttractorId: string;
  readonly title: string;
  readonly excerpt: string;
  readonly sourceWork: '三国演义';
  readonly sourceChapter: string;
  readonly sourceChapterTitle: string;
  readonly sourceEdition: string;
  readonly sourceUrl: string;
}

const WIKISOURCE_EDITION = '毛宗岗评改本（维基文库校本，简体显示）';

export const CAMPAIGN_ORIGINAL_TEXTS: readonly CampaignOriginalTextDefinition[] = [
  {
    originalTextId: 'original.act1.break-eight-gates',
    actId: 'act1.xinye-trial',
    unlockAttractorId: 'attractor.act1.zhaoyun-breaks-formation',
    title: '识阵与破阵',
    excerpt: '“如从东南角上生门击入，往正西景门而出，其阵必乱。”玄德传令，命赵云引军从东南而入。',
    sourceWork: '三国演义',
    sourceChapter: '第三十六回',
    sourceChapterTitle: '玄德用计袭樊城　元直走马荐诸葛',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第036回&oldid=2568002&variant=zh-hans',
  },
  {
    originalTextId: 'original.act2.xushu-recommends-kongming',
    actId: 'act2.xushu-departure',
    unlockAttractorId: 'attractor.act2.xushu-recommends-kongming',
    title: '走马荐诸葛',
    excerpt: '“此人不可屈致，使君可亲往求之。若得此人，无异周得吕望、汉得张良也。”',
    sourceWork: '三国演义',
    sourceChapter: '第三十六回',
    sourceChapterTitle: '玄德用计袭樊城　元直走马荐诸葛',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第036回&oldid=2568002&variant=zh-hans',
  },
  {
    originalTextId: 'original.act3.liu-bei-leaves-letter',
    actId: 'act3.two-visits',
    unlockAttractorId: 'attractor.act3.liu-bei-letter',
    title: '二顾留书',
    excerpt: '“愿借纸笔作一书，留达令兄，以表刘备殷勤之意。”诸葛均遂进文房四宝。',
    sourceWork: '三国演义',
    sourceChapter: '第三十七回',
    sourceChapterTitle: '司马徽再荐名士　刘玄德三顾草庐',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第037回&oldid=2567998&variant=zh-hans',
  },
  {
    originalTextId: 'original.act4.kongming-serves',
    actId: 'act4.third-visit',
    unlockAttractorId: 'attractor.act4.kongming-serves',
    title: '孔明应允出山',
    excerpt: '孔明见其意甚诚，乃曰：“将军既不相弃，愿效犬马之劳。”',
    sourceWork: '三国演义',
    sourceChapter: '第三十八回',
    sourceChapterTitle: '定三分隆中决策　战长江孙氏报仇',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第038回&oldid=4256828&variant=zh-hans',
  },
  {
    originalTextId: 'original.act5.kongming-takes-command',
    actId: 'act5.new-command',
    unlockAttractorId: 'attractor.act5.kongming-deploys-bowang',
    title: '剑印与军令',
    excerpt: '孔明曰：“主公若欲亮行兵，乞假剑印。”玄德便以剑印付孔明。',
    sourceWork: '三国演义',
    sourceChapter: '第三十九回',
    sourceChapterTitle: '荆州城公子三求计　博望坡军师初用兵',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第039回&oldid=2567999&variant=zh-hans',
  },
  {
    originalTextId: 'original.act6.bowang-first-victory',
    actId: 'act6.bowang',
    unlockAttractorId: 'attractor.act6.bowang-victory',
    title: '初出茅庐第一功',
    excerpt: '“博望相持用火攻，指挥如意笑谈中。直须惊破曹公胆，初出茅庐第一功！”',
    sourceWork: '三国演义',
    sourceChapter: '第三十九回',
    sourceChapterTitle: '荆州城公子三求计　博望坡军师初用兵',
    sourceEdition: WIKISOURCE_EDITION,
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第039回&oldid=2567999&variant=zh-hans',
  },
];
