import {
  ROMANCE_CHAPTER_36_PARAGRAPHS,
  ROMANCE_CHAPTER_37_PARAGRAPHS,
  ROMANCE_CHAPTER_38_PARAGRAPHS,
  ROMANCE_CHAPTER_39_PARAGRAPHS,
} from './campaign-original-text-chapters';

export interface CampaignOriginalTextDefinition {
  readonly originalTextId: string;
  readonly actId: string;
  readonly title: string;
  readonly scopeNote: string;
  readonly paragraphs: readonly string[];
  readonly sourceWork: '三国演义';
  readonly sourceChapter: string;
  readonly sourceChapterTitle: string;
  readonly sourceEdition: string;
  readonly sourceUrl: string;
}

const WIKISOURCE_EDITION = '毛宗岗评改本（维基文库固定版本，简体显示）';
const SHARED_CHAPTER_NOTE =
  '本幕与相邻一幕同处这一回。为保留原著完整的起因、转折与收束，此处展示全回，不按游戏分幕截断。';
const COMPLETE_CHAPTER_NOTE =
  '本幕主要事件同属这一回。为保留完整叙事单位，此处展示全回，不只摘取名场面。';

function originalText(
  input: Omit<CampaignOriginalTextDefinition, 'sourceWork' | 'sourceEdition'>,
): CampaignOriginalTextDefinition {
  return {
    ...input,
    sourceWork: '三国演义',
    sourceEdition: WIKISOURCE_EDITION,
  };
}

export const CAMPAIGN_ORIGINAL_TEXTS: readonly CampaignOriginalTextDefinition[] = [
  originalText({
    originalTextId: 'original.act1.break-eight-gates',
    actId: 'act1.xinye-trial',
    title: '第三十六回全文',
    scopeNote: SHARED_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_36_PARAGRAPHS,
    sourceChapter: '第三十六回',
    sourceChapterTitle: '玄德用计袭樊城　元直走马荐诸葛',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第036回&oldid=2568002&variant=zh-hans',
  }),
  originalText({
    originalTextId: 'original.act2.xushu-recommends-kongming',
    actId: 'act2.xushu-departure',
    title: '第三十六回全文',
    scopeNote: SHARED_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_36_PARAGRAPHS,
    sourceChapter: '第三十六回',
    sourceChapterTitle: '玄德用计袭樊城　元直走马荐诸葛',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第036回&oldid=2568002&variant=zh-hans',
  }),
  originalText({
    originalTextId: 'original.act3.liu-bei-leaves-letter',
    actId: 'act3.two-visits',
    title: '第三十七回全文',
    scopeNote: COMPLETE_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_37_PARAGRAPHS,
    sourceChapter: '第三十七回',
    sourceChapterTitle: '司马徽再荐名士　刘玄德三顾草庐',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第037回&oldid=2567998&variant=zh-hans',
  }),
  originalText({
    originalTextId: 'original.act4.kongming-serves',
    actId: 'act4.third-visit',
    title: '第三十八回全文',
    scopeNote: COMPLETE_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_38_PARAGRAPHS,
    sourceChapter: '第三十八回',
    sourceChapterTitle: '定三分隆中决策　战长江孙氏报仇',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第038回&oldid=4256828&variant=zh-hans',
  }),
  originalText({
    originalTextId: 'original.act5.kongming-takes-command',
    actId: 'act5.new-command',
    title: '第三十九回全文',
    scopeNote: SHARED_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_39_PARAGRAPHS,
    sourceChapter: '第三十九回',
    sourceChapterTitle: '荆州城公子三求计　博望坡军师初用兵',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第039回&oldid=2567999&variant=zh-hans',
  }),
  originalText({
    originalTextId: 'original.act6.bowang-first-victory',
    actId: 'act6.bowang',
    title: '第三十九回全文',
    scopeNote: SHARED_CHAPTER_NOTE,
    paragraphs: ROMANCE_CHAPTER_39_PARAGRAPHS,
    sourceChapter: '第三十九回',
    sourceChapterTitle: '荆州城公子三求计　博望坡军师初用兵',
    sourceUrl:
      'https://zh.wikisource.org/w/index.php?title=三國演義/第039回&oldid=2567999&variant=zh-hans',
  }),
];
