export type CampaignJournalEntryKind = 'allusion' | 'artifact';

export type CampaignJournalUnlockRule =
  | { readonly kind: 'fact'; readonly factId: string }
  | { readonly kind: 'attractor'; readonly attractorId: string };

export interface CampaignJournalEntryDefinition {
  readonly entryId: string;
  readonly kind: CampaignJournalEntryKind;
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly context: string;
  readonly significance: string;
  readonly sourceLabel: string;
  readonly relatedCharacterIds: readonly string[];
  readonly unlock: CampaignJournalUnlockRule;
  readonly knowledgeBoundary?: string;
}

export const SIX_ACT_CAMPAIGN_JOURNAL: readonly CampaignJournalEntryDefinition[] = [
  {
    entryId: 'journal.allusion.xushu-breaks-eight-gates',
    kind: 'allusion',
    title: '徐庶识阵',
    category: '知兵',
    summary: '徐庶依据轻兵、小旗与中军迹象的差异，逐步辨明曹仁阵势的虚实。',
    context:
      '曹仁列八门金锁阵逼近新野。眼前换位只能证明轻重不同步，真正的判断仍须把旗号、车辙与营门一并核验。',
    significance:
      '此事记下的不是一句答案，而是“先分亲见与推断，再让军师据证判断”的知兵方法。破阵主功仍归徐庶与赵云。',
    sourceLabel: '《三国演义》第三十六回',
    relatedCharacterIds: ['xu-shu', 'zhao-yun', 'cao-ren'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act1.xushu-recognizes-formation' },
  },
  {
    entryId: 'journal.allusion.xushu-recommends-kongming',
    kind: 'allusion',
    title: '回马荐贤',
    category: '荐贤',
    summary: '徐庶离开新野后回马荐举诸葛亮，为刘备此后的隆中求贤留下方向。',
    context:
      '书信真伪虽有疑点，徐庶仍不能拿母亲安危冒险。他选择离去，却没有让刘备的求贤之路就此中断。',
    significance: '忠孝抉择与知遇之报在同一场送别中相接。荐贤只提供方向，并不替刘备完成求贤。',
    sourceLabel: '《三国演义》第三十六回',
    relatedCharacterIds: ['xu-shu', 'liu-bei', 'zhuge-liang'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act2.xushu-recommends-kongming' },
  },
  {
    entryId: 'journal.allusion.three-visits',
    kind: 'allusion',
    title: '三顾茅庐',
    category: '求贤',
    summary: '刘备两访不遇仍不改其志，第三次以礼亲往，终于请得诸葛亮出山。',
    context:
      '道路、风雪、等待与同行人的疑虑不断增加求贤成本。刘备的决定没有被一次不遇或一时不满改写。',
    significance:
      '诚意不是礼节装饰，而是愿意承担反复求访的现实代价，并让被求之人保有自己的判断与选择。',
    sourceLabel: '《三国演义》第三十七至三十八回',
    relatedCharacterIds: ['liu-bei', 'zhuge-liang', 'guan-yu', 'zhang-fei'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act4.kongming-serves' },
  },
  {
    entryId: 'journal.allusion.longzhong-counsel',
    kind: 'allusion',
    title: '隆中对',
    category: '天下',
    summary: '诸葛亮从曹操、孙权与荆益形势出发，为刘备铺陈可执行的天下方略。',
    context:
      '这场核心问策由刘备与诸葛亮私下完成。玩家可以看见原著名场面，亲卫却仍在外侧履行护卫职责。',
    significance:
      '方略的价值在于把人心、地势、时机与先后次序连成行动链，而不是把后世结果当成当时人人皆知的答案。',
    sourceLabel: '《三国演义》第三十八回',
    relatedCharacterIds: ['liu-bei', 'zhuge-liang'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act4.longzhong-private-counsel' },
    knowledgeBoundary: '读者可见；未获刘备转述的内容不进入亲卫知识。',
  },
  {
    entryId: 'journal.allusion.bowang-victory',
    kind: 'allusion',
    title: '火烧博望',
    category: '初捷',
    summary: '赵云诱敌、关张伏击、诸葛亮统筹火攻，博望坡公开首胜由此形成。',
    context:
      '新军磨合、军令权责、引火条件、撤路与信号必须先后衔接。任何局部疏漏都会转化为具体代价。',
    significance:
      '胜果属于完整协同链。亲卫能够改变职责范围内的伤亡、军资与补救结果，但不夺取军师和名将主功。',
    sourceLabel: '《三国演义》第三十九回',
    relatedCharacterIds: ['zhuge-liang', 'zhao-yun', 'guan-yu', 'zhang-fei'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act6.bowang-victory' },
  },
  {
    entryId: 'journal.artifact.eight-gates-formation',
    kind: 'artifact',
    title: '八门金锁阵',
    category: '阵法',
    summary: '以八门布列迷惑来敌、调度兵势的阵法；门名不等于眼前真实兵力所在。',
    context:
      '本局所见为轻兵与小旗换位，中军大旗、粮车重辙和两处营门未动。观察只能支持“主力未随之换位”。',
    significance:
      '阵法条目保存形制与辨识边界，提醒玩家不要把阵名、传闻或单一迹象直接当成可执行结论。',
    sourceLabel: '《三国演义》第三十六回',
    relatedCharacterIds: ['xu-shu', 'cao-ren', 'zhao-yun'],
    unlock: { kind: 'fact', factId: 'fact.act1.light-troops-shifted' },
  },
  {
    entryId: 'journal.artifact.forged-letter',
    kind: 'artifact',
    title: '伪书',
    category: '文书',
    summary: '借亲属笔迹与使者来路取信的书信，是逼迫徐庶离开新野的关键媒介。',
    context:
      '印记、驿证和来路可以提高或降低可信度，却不能让亲卫替徐庶决定是否承担母亲可能受难的风险。',
    significance: '文书既是证据载体，也可能成为操控信息的工具；核验结果必须保留不确定性。',
    sourceLabel: '《三国演义》第三十六回',
    relatedCharacterIds: ['xu-shu', 'sun-qian'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act2.forged-letter-arrives' },
  },
  {
    entryId: 'journal.artifact.longzhong-cottage',
    kind: 'artifact',
    title: '隆中草庐',
    category: '居所',
    summary: '诸葛亮躬耕与会客之所，也是刘备多次求访、等待并守礼的具体地点。',
    context:
      '草庐内外有明确知识与职责边界：来客能够确认是否有人应门，却不能因来到门前便获知主人行踪与私谈。',
    significance: '名物不只是背景装饰；道路、门内门外与候见秩序共同决定人物能看见什么、能做什么。',
    sourceLabel: '《三国演义》第三十七至三十八回',
    relatedCharacterIds: ['liu-bei', 'zhuge-liang', 'zhuge-jun'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act3.first-visit-absence' },
  },
  {
    entryId: 'journal.artifact.liu-bei-letter',
    kind: 'artifact',
    title: '刘备留书',
    category: '书札',
    summary: '二顾不遇后由刘备亲笔写成，并当面交给诸葛均转达求贤之意。',
    context:
      '亲笔与当面交接共同构成这封书札的责任链。亲卫可以在场见证，但不能代写、代交或冒认完成。',
    significance: '书札把未能见面的遗憾变成可追溯的承诺，也为第三次求访保留了连续性。',
    sourceLabel: '《三国演义》第三十七回',
    relatedCharacterIds: ['liu-bei', 'zhuge-jun', 'zhuge-liang'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act3.liu-bei-letter' },
  },
  {
    entryId: 'journal.artifact.bowang-orders',
    kind: 'artifact',
    title: '博望军令',
    category: '军令',
    summary: '由主君授权、军师部署、将领承接并以信号和时序落实的一组战前命令。',
    context:
      '命令必须说明对象、触发条件、次序与异常回报。剑印或身份只能证明授权，不能替代可执行内容。',
    significance:
      '本局把军令视为责任链，而非一句不可质疑的口号；合理质疑应落实为复诵、核验与备用方案。',
    sourceLabel: '《三国演义》第三十九回',
    relatedCharacterIds: ['liu-bei', 'zhuge-liang', 'guan-yu', 'zhang-fei'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act5.kongming-deploys-bowang' },
  },
  {
    entryId: 'journal.artifact.fire-signals',
    kind: 'artifact',
    title: '引火物与号旗',
    category: '军具',
    summary: '火攻所需材料与传令信号，必须同风向、撤路和伏兵状态一起复核。',
    context:
      '湿料、错旗或信号中断都可能把原本正确的部署变成局部伤亡与失序，不能被公开胜果自动抹去。',
    significance: '名物条目保存的是器物怎样进入行动链：谁核验、何时使用、失效后怎样补救。',
    sourceLabel: '《三国演义》第三十九回',
    relatedCharacterIds: ['zhuge-liang', 'zhao-yun'],
    unlock: { kind: 'attractor', attractorId: 'attractor.act6.ambush-and-fire' },
  },
];
