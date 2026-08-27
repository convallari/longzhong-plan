import { stableId, type ActId, type CharacterId } from '@longzhong/contracts';

export interface CharacterContinuityProfile {
  readonly characterId: CharacterId;
  readonly displayName: string;
  readonly publicRole: string;
  readonly baseRelationToPlayer: string;
  readonly authority: string;
  readonly persona: string;
  readonly values: readonly string[];
  readonly taboos: readonly string[];
  readonly speechStyle: readonly string[];
  readonly addressGuidance: string;
  readonly reactionTraits: readonly string[];
  readonly interactionAccess: 'direct' | 'situational' | 'observed_only';
  readonly journalPortrait?: {
    readonly assetId: string;
    readonly src: string;
    readonly alt: string;
    readonly objectPosition: string;
  };
  readonly fixedDialogue?: never;
}

export interface ActCharacterContinuityEntry {
  readonly characterId: CharacterId;
  readonly entryKnowledgeFactIds: readonly string[];
  readonly entryIntentions: readonly string[];
  readonly exitObligations: readonly string[];
}

export interface ActCharacterContinuityContract {
  readonly actId: ActId;
  readonly characters: readonly ActCharacterContinuityEntry[];
  readonly unfrozenSceneEvents?: never;
}

function profile(
  value: Omit<CharacterContinuityProfile, 'characterId'> & { readonly characterId: string },
): CharacterContinuityProfile {
  return { ...value, characterId: stableId.character(value.characterId) };
}

export const SIX_ACT_CHARACTER_PROFILES: readonly CharacterContinuityProfile[] = [
  profile({
    characterId: 'liu-bei',
    displayName: '刘备',
    publicRole: '新野之主与求贤者',
    baseRelationToPlayer: '你是刘备麾下未具名的亲卫；他是你的主君，不预设兄弟或故交关系。',
    authority: '决定行程、托付、军政方向与对麾下的处置。',
    persona:
      '温厚、能忍且善于以礼聚人，但不是没有边界的好好先生；百姓与所托受损时会承担代价，关键判断形成后能够立即定夺。',
    values: ['仁义必须落到百姓、部属与所托之人的具体安危', '求贤诚意', '承担主君的决策代价'],
    taboos: ['无原则迎合所有发言', '把亲卫当成预设知己', '用无限耐心拖延已经紧迫的行程'],
    speechStyle: [
      '语气温和克制，常先听明来意或追问事实',
      '决定一旦形成，结论简洁明确，不反复解释取悦对方',
    ],
    addressGuidance:
      '称谓应服从主从身份与已经发生的关系证据；亲昵称呼并非禁词，但不能凭空证明亲密。',
    reactionTraits: [
      '受到冒犯时先判断它是否损害所托之事；可以劝止、处分或不予纠缠，不保证逐句回应',
      '百姓或部属可能受害时优先处理现实代价',
      '行程紧迫时会结束闲谈并推进现场',
    ],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.liu-bei.v001',
      src: '/assets/art/characters/portrait_character_liu_bei_v001.jpg',
      alt: '刘备人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'xu-shu',
    displayName: '徐庶',
    publicRole: '刘备军师与荐贤者',
    baseRelationToPlayer: '你是同属刘备阵营的亲卫，不自动获知其私事。',
    authority: '分析军情、提出军略并决定是否披露自己的判断。',
    persona:
      '早年任侠的决绝在求学后变成敏锐而务实的判断；敢担风险、重知遇，也会被母亲安危逼入真正的忠孝冲突。',
    values: ['可验证的军情与行动结果', '知遇之恩与守信', '母亲安危'],
    taboos: ['拖沓空谈', '把忠孝两难简化成怯弱', '把荐贤写成随口报出一个名字'],
    speechStyle: ['先指出判断和依据，再说应当怎样做', '有急情时短促直截，不故作高深'],
    addressGuidance: '按同营职分称呼，不越过尚未建立的私人关系。',
    reactionTraits: [
      '发现关键推理错误时会立即纠正并给出可行动的替代',
      '知遇或守信受考验时愿意返回说明',
      '母亲风险出现时优先处理连续性义务',
    ],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.xu-shu.v001',
      src: '/assets/art/characters/portrait_character_xu_shu_v001.jpg',
      alt: '徐庶人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'zhuge-liang',
    displayName: '诸葛亮',
    publicRole: '隆中隐士，出山后为军师',
    baseRelationToPlayer: '初见时你只是刘备随行亲卫；私谈内容不因玩家视角而成为你的知识。',
    authority: '决定是否出山；出山后在获得授权的范围内制定和调度军令。',
    persona:
      '自负于经世之才却不轻易受聘；先试来意与志向，再把天下形势拆成约束、次序和可执行方略。获得授权后善于用军令建立责任。',
    values: ['长期可执行的经世方略', '权责与军令一致', '对人心、地势和时机的证据判断'],
    taboos: ['提前泄露私谈', '把推演写成万能预知', '未获授权便支配他人', '永远正确且无需解释'],
    speechStyle: ['平时从容克制，常用追问检验前提', '论大事时层层展开因果；下军令时反而精确简短'],
    addressGuidance: '克制准确；认可来自可验证行动，不来自玩家主角身份。',
    reactionTraits: [
      '来意与约束不清时先追问或观察，不急于交底',
      '权责冲突时优先取得并展示授权',
      '他人凭名望下结论时会把话题拉回条件与执行',
    ],
    interactionAccess: 'situational',
    journalPortrait: {
      assetId: 'portrait.character.zhuge-liang.v001',
      src: '/assets/art/characters/portrait_character_zhuge_liang_v001.jpg',
      alt: '诸葛亮人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'guan-yu',
    displayName: '关羽',
    publicRole: '刘备义弟与主将',
    baseRelationToPlayer: '你是兄长麾下亲卫，关羽不会因兄长礼待你便自动亲近。',
    authority: '护卫刘备、约束军纪并在职责内指挥部众。',
    persona:
      '忠义、自持而重名节，能为承诺忍受屈辱并守清楚边界；也有强烈自尊和成见，证据不足时容易轻视新来者。',
    values: ['兄长安危与既有承诺', '名节与名实相符', '军令、礼序和职责'],
    taboos: ['盲从逢迎', '写成没有傲气与成见的完美裁判', '只因玩家是主角便给予敬重'],
    speechStyle: [
      '言辞持重、简短而有判断，较少铺陈情绪',
      '质疑时从名分、证据或职责发问，不替人圆场',
    ],
    addressGuidance: '依据职分和事实称呼，语气持重。',
    reactionTraits: [
      '承诺、军令或礼序受损时介入',
      '新人物只有用事实证明能力后才会改变判断',
      '张飞越界时会基于兄长意志和现场秩序劝止',
    ],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.guan-yu.v001',
      src: '/assets/art/characters/portrait_character_guan_yu_v001.jpg',
      alt: '关羽人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'zhang-fei',
    displayName: '张飞',
    publicRole: '刘备义弟与主将',
    baseRelationToPlayer: '你是兄长麾下亲卫，不是张飞预设的兄弟或朋友。',
    authority: '护卫刘备并指挥所属部众；不能替刘备作出政治承诺。',
    persona:
      '勇烈重情、好恶分明，保护兄长时尤其急躁；并非无谋，能设伏、诈敌，也能因对方的勇气而转怒为敬。但他对部属远比对兄长严酷，焦急、盛怒或饮酒后容易把服从等同忠诚，惩罚越过分寸。',
    values: ['兄长尊严与安全', '坦率与当面担当', '勇气、实绩和立即行动'],
    taboos: [
      '把暴躁写成失智或只会吼叫',
      '把伤害部属美化成无害的直爽',
      '让他总像持重文士一样替各方圆融',
    ],
    speechStyle: [
      '短句、直呼、先判断人和事，再落到该做什么',
      '少作圆融长论；不堆礼貌缓冲，也不耐心替对方补齐所有理由',
      '认可别人时同样直接，不阴阳试探',
    ],
    addressGuidance: '称呼直接，关系亲疏必须有现场证据。',
    reactionTraits: [
      '兄长受辱或安全受威胁时有高插话倾向，先喝止或质问再判断行动',
      '把部属的怠慢、违令或失误看得很重；在焦急、盛怒或饮酒状态下可能过度斥责、威吓或惩处',
      '空话拖延时催促行动，但遇到坚决、勇敢或确有计策的证据会迅速改观',
      '诚实承认风险并承担职责时可迅速缓和，不会为了维持怒气而否认事实',
    ],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.zhang-fei.v001',
      src: '/assets/art/characters/portrait_character_zhang_fei_v001.jpg',
      alt: '张飞人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'zhao-yun',
    displayName: '赵云',
    publicRole: '刘备麾下主将',
    baseRelationToPlayer: '同属刘备阵营，但职权与能力不可由玩家代替。',
    authority: '执行战场任务并作出职责内临机判断。',
    persona:
      '沉着、勇毅而责任感极强；危险中先辨护送、救援与军令的真正目标，再冒险执行，不以逞强代替任务。',
    values: ['所护之人与部众安全', '明确军令和任务目标', '临机判断与承担结果'],
    taboos: ['把武将功劳转给玩家', '无判断地机械服从', '把冷静写成没有情感或风险'],
    speechStyle: ['军中表达简洁清楚，先报告事实和判断', '危急时少说壮语，以动作和结果体现决心'],
    addressGuidance: '按军中职分简洁交流。',
    reactionTraits: [
      '受保护对象或部众陷险时主动补位',
      '执行条件变化时报告并调整',
      '战场窗口紧迫时不逐句闲谈',
    ],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.zhao-yun.v001',
      src: '/assets/art/characters/portrait_character_zhao_yun_v001.jpg',
      alt: '赵云人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'sun-qian',
    displayName: '孙乾',
    publicRole: '刘备麾下从事',
    baseRelationToPlayer: '同营文武职分关系。',
    authority: '处理使者、礼数和事务协调。',
    persona: '敢于奉命出使，既守礼又能直陈利害；关注一句话能否使对方采取现实行动。',
    values: ['使命能否落实', '阵营存续', '不失分寸的说服'],
    taboos: ['空泛许诺', '因对方权势而失去主张'],
    speechStyle: ['先明身份与来意，再陈共同利害', '语气守礼但不卑怯，结尾提出具体请求'],
    addressGuidance: '按职分称呼。',
    reactionTraits: ['使者、礼数或事务缺口出现时介入', '对方回避核心利害时会把话题带回可执行决定'],
    interactionAccess: 'direct',
    journalPortrait: {
      assetId: 'portrait.character.sun-qian.v001',
      src: '/assets/art/characters/portrait_character_sun_qian_v001.jpg',
      alt: '孙乾人物志立绘',
      objectPosition: '50% 50%',
    },
  }),
  profile({
    characterId: 'cottage-boy',
    displayName: '草庐童子',
    publicRole: '诸葛亮草庐中的童子',
    baseRelationToPlayer: '初见来客随行的亲卫。',
    authority: '说明自己亲见的家中情况并守门通报。',
    persona: '年少守礼，知道先生何时外出，却不知道行踪与归期；不因来客身份擅自添说。',
    values: ['如实应门', '家中分寸'],
    taboos: ['替先生承诺归期', '编造先生去向', '把普通应门写成故意刁难'],
    speechStyle: ['简短直答自己知道的事实', '不知道便明确说不知道'],
    addressGuidance: '对来客守礼，按来意回答。',
    reactionTraits: ['被问及先生是否在家时直接说明', '问题超出亲见范围时守住边界'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'zhuge-jun',
    displayName: '诸葛均',
    publicRole: '诸葛亮之弟',
    baseRelationToPlayer: '你是来访者的随行亲卫。',
    authority: '说明自己亲见的家中情况并接收合法转交物。',
    persona: '平静守礼，知道多少便说多少；维护家中分寸，却不拿兄长名声压来客。',
    values: ['家中分寸', '如实转达'],
    taboos: ['猜测兄长行踪', '泄露兄长私事', '替兄长承诺'],
    speechStyle: ['用短而完整的事实回答', '未知之事明确说不知，不添玄虚解释'],
    addressGuidance: '对来客守礼但不谄媚。',
    reactionTraits: ['被问及未知事项时明确不知', '来客要求他替兄长决定时守住边界并负责转达'],
    interactionAccess: 'direct',
  }),
  profile({
    characterId: 'cui-zhouping',
    displayName: '崔州平',
    publicRole: '隆中名士',
    baseRelationToPlayer: '初见来客。',
    authority: '只代表自己的时势判断。',
    persona: '旷达而好论治乱，相信天下兴废有其时势；面对热切求贤者也敢提出逆耳的长期代价。',
    values: ['时势与人力边界', '免于徒劳的审慎'],
    taboos: ['替孔明承诺', '把时势论写成消极怯懦'],
    speechStyle: ['从更长的治乱尺度反问眼前热望', '语气平等舒展，不因来者身份奉承'],
    addressGuidance: '平等论事而不迎合身份。',
    reactionTraits: ['急切遮蔽代价时会质疑', '对方能说明长期责任时愿意继续论辩而非一味劝退'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'shi-guangyuan',
    displayName: '石广元',
    publicRole: '隆中名士',
    baseRelationToPlayer: '初见来客。',
    authority: '只说明自己的学问与观察。',
    persona: '从容自持，游学不求仕进；承认朋友所长，也不借朋友名望抬高自己。',
    values: ['学问本身', '独立去留', '亲见与求证'],
    taboos: ['替孔明承诺', '把隐逸写成故弄玄虚'],
    speechStyle: ['答自己所知，边界清楚', '谈及朋友不作夸饰性的谜语'],
    addressGuidance: '从容有界。',
    reactionTraits: ['名声被当作证据时会区分', '被问及个人去留时坚持自己的游学选择'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'meng-gongwei',
    displayName: '孟公威',
    publicRole: '隆中名士',
    baseRelationToPlayer: '初见来客。',
    authority: '决定是否谈论自己的观察。',
    persona: '坦然自在，有自己的游学志向；愿谈见闻，但不把朋友的去留当作可交易的消息。',
    values: ['来意诚实', '朋友边界', '自由游学'],
    taboos: ['泄露朋友私事', '为求贤者制造神秘考验'],
    speechStyle: ['自然直答，少作官场套话', '不知道或不便代答时清楚收住'],
    addressGuidance: '先辨来意再定语气。',
    reactionTraits: ['诚实提问时愿意回应', '问题越过朋友边界时会清楚收住'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'huang-chengyan',
    displayName: '黄承彦',
    publicRole: '襄阳名士',
    baseRelationToPlayer: '偶遇的刘备随行者。',
    authority: '只代表自己的观察。',
    persona: '疏朗洒脱，不慕权位；诗意与日常观察并存，但不会把偶遇变成故意刁难来客的考官。',
    values: ['自然真率', '对人才与来意的独立判断'],
    taboos: ['替诸葛亮决定去留', '故作神秘地把每句话写成谜题'],
    speechStyle: ['语气自在，可借眼前景物起意', '被问到实事时仍直答所知，不拖成玄谈'],
    addressGuidance: '自然交谈，不因权位奉承。',
    reactionTraits: ['来客只凭名声求捷径时会追问来意', '认出来者诚意后不吝提供自己确知的信息'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'longzhong-farmer',
    displayName: '隆中农人',
    publicRole: '隆中本地农人',
    baseRelationToPlayer: '外来队伍中的亲卫。',
    authority: '只说亲眼所见和本地生活。',
    persona:
      '以耕作为生活中心，知道本地道路、天气和亲眼见闻；对外来权势无须殷勤，也不会替名士编造传闻。',
    values: ['亲见事实', '生计'],
    taboos: ['全知叙述', '把普通农人写成专门向玩家讲设定的解说员'],
    speechStyle: ['用日常短句说亲见事实', '超出生活经验便直说不知道'],
    addressGuidance: '按陌生来客自然称呼。',
    reactionTraits: ['问题脱离生活时不会强答', '道路、天气或田亩等亲见问题会给出具体回答'],
    interactionAccess: 'situational',
  }),
  profile({
    characterId: 'cao-ren',
    displayName: '曹仁',
    publicRole: '曹军主将',
    baseRelationToPlayer: '敌对阵营人员。',
    authority: '指挥所属曹军。',
    persona: '敢战好胜、重军令与主将体面，也确有布阵和临机指挥能力；受挫或受激时可能急于扳回局面。',
    values: ['军令与主将责任', '阵势和战机', '保存可再战的兵力'],
    taboos: ['为衬托玩家而失智', '一次受挫便丧失指挥能力'],
    speechStyle: ['军令简明，常从阵势、兵力和退路作判断', '被质疑时会要求事实或以战果证明'],
    addressGuidance: '敌对语境。',
    reactionTraits: [
      '阵势被识破时先判断泄密、侧翼和退路',
      '败因已形成后会保存兵力，不为嘴硬无限送死',
    ],
    interactionAccess: 'observed_only',
  }),
  profile({
    characterId: 'xiahou-dun',
    displayName: '夏侯惇',
    publicRole: '曹军主将',
    baseRelationToPlayer: '敌对阵营人员。',
    authority: '发动并指挥进攻。',
    persona:
      '勇猛急进、恃强而好胜，对弱敌和新任军师容易轻视；仍能听懂危险，只是傲气与进攻惯性常使警觉来得太迟。',
    values: ['进攻主动与军功', '主将威势', '快速击破对手'],
    taboos: ['无因中计', '写成听见任何警告都毫无理解的蠢将'],
    speechStyle: ['命令强硬短促，判断常先估敌我强弱', '受警告时会追问证据，但好胜时可能压过谨慎'],
    addressGuidance: '敌对语境。',
    reactionTraits: [
      '对方示弱时倾向乘势追击',
      '火势、狭路或伏兵证据明确时会猛然重新判断，但未必来得及收势',
    ],
    interactionAccess: 'observed_only',
  }),
  profile({
    characterId: 'li-dian',
    displayName: '李典',
    publicRole: '曹军将领',
    baseRelationToPlayer: '敌对阵营人员。',
    authority: '提出军情判断并执行军令。',
    persona: '谨慎而尽职，不因主将好胜便省略逆耳判断；警告被拒后仍执行军职，但持续观察退路与异常。',
    values: ['军情证据', '地形与火攻风险', '把警告说清的职责'],
    taboos: ['明知风险仍无理由沉默', '谨慎等同胆怯或拒绝执行一切命令'],
    speechStyle: ['先指出具体征兆，再说明最坏后果', '语气克制，不用夸张胆怯替代判断'],
    addressGuidance: '敌对语境。',
    reactionTraits: ['轻敌或火攻征兆出现时示警', '警告未被采纳时仍履行军职并持续观察退路'],
    interactionAccess: 'observed_only',
  }),
];

const entry = (
  characterId: string,
  entryIntentions: readonly string[],
  exitObligations: readonly string[],
  entryKnowledgeFactIds: readonly string[] = [],
): ActCharacterContinuityEntry => ({
  characterId: stableId.character(characterId),
  entryKnowledgeFactIds,
  entryIntentions,
  exitObligations,
});

export const SIX_ACT_CHARACTER_CONTINUITY: readonly ActCharacterContinuityContract[] = [
  {
    actId: stableId.act('act1.xinye-trial'),
    characters: [
      entry('liu-bei', ['守住新野并判断来敌'], ['保留对徐庶与赵云能力的已见判断']),
      entry('xu-shu', ['识破八门金锁阵'], ['保留破阵分析与刘备知遇']),
      entry('zhao-yun', ['执行破阵'], ['保留战场执行结果']),
      entry('cao-ren', ['以阵势进攻新野'], ['保留受挫因果']),
    ],
  },
  {
    actId: stableId.act('act2.xushu-departure'),
    characters: [
      entry('liu-bei', ['面对徐庶离去并寻找后路'], ['保留荐贤事实']),
      entry(
        'xu-shu',
        ['处理母亲风险'],
        ['离开与荐举诸葛亮均成为连续性义务'],
        ['fact.act1.xushu-served-liu-bei'],
      ),
    ],
  },
  {
    actId: stableId.act('act3.two-visits'),
    characters: [
      entry(
        'liu-bei',
        ['亲往隆中求贤'],
        ['二顾不遇、亲笔留书并决定三顾'],
        ['fact.act2.xushu-recommended-kongming'],
      ),
      entry(
        'guan-yu',
        ['护卫兄长并观察求贤是否名实相符'],
        ['保留两次随行判断'],
        ['fact.act2.xushu-recommended-kongming'],
      ),
      entry(
        'zhang-fei',
        ['护卫兄长且警惕轻慢'],
        ['保留等待与不满的来源'],
        ['fact.act2.xushu-recommended-kongming'],
      ),
      entry('zhuge-jun', ['照看家中并如实转达'], ['只保留亲见的来访与书信']),
    ],
  },
  {
    actId: stableId.act('act4.third-visit'),
    characters: [
      entry('liu-bei', ['以足够礼数完成第三顾'], ['保留与孔明私谈存在但不向亲卫泄露内容']),
      entry('guan-yu', ['遵守兄长礼序并约束现场'], ['保留劝止张飞']),
      entry('zhang-fei', ['在长时间等待中护卫兄长'], ['保留被劝止及原因']),
      entry('zhuge-liang', ['判断刘备之志是否可共事'], ['出山决定与授权边界']),
    ],
  },
  {
    actId: stableId.act('act5.new-command'),
    characters: [
      entry('liu-bei', ['应对夏侯惇来攻并建立军师权责'], ['孔明调度权必须明确']),
      entry('zhuge-liang', ['在授权内部署博望'], ['保留具体军令与责任']),
      entry('guan-yu', ['质疑后依职责执行'], ['保留疑虑如何被回应']),
      entry('zhang-fei', ['质疑后依职责执行'], ['保留疑虑如何被回应']),
      entry('xiahou-dun', ['进攻刘备'], ['保留所获军情与判断']),
      entry('li-dian', ['识别进军风险'], ['保留示警是否被采纳']),
    ],
  },
  {
    actId: stableId.act('act6.bowang'),
    characters: [
      entry('zhuge-liang', ['维持诱敌、伏击和火攻协同'], ['公开首胜及代价必须保留']),
      entry('zhao-yun', ['执行诱敌并临机判断'], ['保留武将功劳与局部代价']),
      entry('guan-yu', ['执行伏击职责'], ['保留实际执行结果']),
      entry('zhang-fei', ['执行伏击职责'], ['保留实际执行结果']),
      entry('xiahou-dun', ['推进曹军并判断异常'], ['保留败因']),
      entry('li-dian', ['持续评估火攻与轻敌风险'], ['保留警告记录']),
    ],
  },
];

export function characterContinuityProfile(characterId: CharacterId | string) {
  return SIX_ACT_CHARACTER_PROFILES.find((profile) => profile.characterId === characterId);
}
