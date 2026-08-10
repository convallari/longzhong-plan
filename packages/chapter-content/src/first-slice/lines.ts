import { dialogue, narration, system, thought } from './line-builders';

export const FIRST_SLICE_LINES = [
  narration(
    'line.act4.awakening.narration.001',
    '马铃声近在耳边。手掌正握着缰绳，身上是刘备亲卫的旧甲。',
  ),
  thought(
    'line.act4.awakening.player.001',
    'player',
    '我记得自己不属于这里。可“后来”究竟怎样，脑海里只剩彼此打架的残片。',
  ),
  narration(
    'line.act4.awakening.narration.002',
    '有人回头招呼跟上。前方三骑正往隆中去，同行者自然地让出亲卫的位置，仿佛这一切本来如此。',
  ),
  system(
    'line.act4.awakening.system.001',
    '这份后世记忆既可相信，也可怀疑；历史不会替每一个“后来”作证。',
  ),

  narration(
    'line.act4.approach.narration.001',
    '新春吉日，刘备斋戒熏沐后第三次往卧龙冈去。关羽、张飞与一队从者同行。',
  ),
  narration(
    'line.act4.approach.narration.002',
    '离草庐半里，刘备下马步行。空鞍的缰绳落在手中，山风里有新泥、松枝和马汗的气味。',
  ),
  narration(
    'line.act4.approach.narration.003',
    '诸葛均说兄长昨夜已归。刘备的脚步快了一瞬，又重新压稳。',
  ),
  narration(
    'line.act4.approach.observe.001',
    '山路窄而潮，马队若忽然转身，很容易挤乱。草庐外没有设防，只有几处能避风的空地。',
  ),
  dialogue('line.act4.approach.player.ask', 'player', '主公，前两次都未见到，为何还要亲自再来？'),
  dialogue(
    'line.act4.approach.liu-bei.ask',
    'liu-bei',
    '因为我要请的不是一时应急之人。若连这一程都不肯走，何谈以诚待贤。',
  ),
  dialogue(
    'line.act4.approach.liu-bei.free',
    'liu-bei',
    '我听见了。此行不必急着替后事下结论，先把眼前的路看清。',
  ),

  dialogue(
    'line.act4.order.narration.001',
    'servant-boy',
    '先生昨夜方归，今日倦怠，正在草堂昼寝。',
  ),
  dialogue(
    'line.act4.order.liu-bei.001',
    'liu-bei',
    '不必惊动先生。云长、翼德在门首候着；你同从者留在外侧，看住人马，约束声息。',
  ),
  dialogue(
    'line.act4.order.narration.002',
    'zhang-fei',
    '这般傲慢！俺也去屋后放把火，看他醒是不醒！',
  ),
  dialogue(
    'line.act4.order.guan-yu.001',
    'guan-yu',
    '三弟休得胡来。兄长以礼求贤，你我不可坏他诚意。',
  ),
  narration(
    'line.act4.order.narration.003',
    '张飞的脚步在门后停了一息，最终跟着关羽出来。屋后始终没有火光。',
  ),
  dialogue('line.act4.order.player.001', 'player', '属下领命。人马和外围由我照看。'),

  dialogue(
    'line.act4.question.zhang-fei.001',
    'zhang-fei',
    '哥哥三番屈礼，他倒睡得安稳。你也觉得这等候理所当然？',
  ),
  dialogue(
    'line.act4.question.player.order',
    'player',
    '我明白三将军替主公不平。但主公既命等候，我们先把这道命守住。',
  ),
  dialogue(
    'line.act4.question.zhang-fei.order',
    'zhang-fei',
    '命令俺听得见。你若真懂，就别只会拿哥哥压我——说说你准备做什么。',
  ),
  dialogue(
    'line.act4.question.player.duty',
    'player',
    '先生本事如何，我不敢空断。先把马匹、外围和随从看稳，别让主公再分心。',
  ),
  dialogue('line.act4.question.zhang-fei.duty', 'zhang-fei', '这还像句当值的话。那就挑一处看牢。'),
  dialogue(
    'line.act4.question.player.reserve',
    'player',
    '我没亲见孔明，不敢断他的本事。眼下只做眼前该做的事。',
  ),
  dialogue(
    'line.act4.question.zhang-fei.reserve',
    'zhang-fei',
    '倒知道自己没看见什么。少说虚话，拿行动给俺看。',
  ),
  dialogue(
    'line.act4.question.player.echo',
    'player',
    '我也觉得主公不必再等。这样屈礼，未免太过。',
  ),
  dialogue(
    'line.act4.question.zhang-fei.echo',
    'zhang-fei',
    '附和俺容易。哥哥叫你照看外面，你若因此乱了本分，俺先问你。',
  ),
  dialogue('line.act4.question.player.silence', 'player', '……'),
  dialogue(
    'line.act4.question.zhang-fei.silence',
    'zhang-fei',
    '不答也算个答。那便别躲在沉默后头，做给俺看。',
  ),
  dialogue(
    'line.act4.question.player.future',
    'player',
    '若我说自己来自很久以后，知道这次等待会改变天下，你会信吗？',
  ),
  dialogue(
    'line.act4.question.zhang-fei.future',
    'zhang-fei',
    '俺只听见一个怪说法，没看见半点凭据。先别拿“以后”压人，把眼前的差事办了。',
  ),
  dialogue('line.act4.question.player.ask', 'player', '三将军觉得，这样等下去真的值得吗？'),
  dialogue(
    'line.act4.question.zhang-fei.ask',
    'zhang-fei',
    '俺正想问这个。可哥哥已经选了等——你呢，准备怎么把自己的位置站住？',
  ),
  dialogue(
    'line.act4.question.zhang-fei.free',
    'zhang-fei',
    '俺听见的是你自己的话，不替你改。接下来便看你准备怎么做。',
  ),

  narration(
    'line.act4.duty.narration.001',
    '张飞没有再追问孔明。他看向散在山道旁的从者与马匹，等刚才那句话落到眼前。',
  ),
  dialogue('line.act4.duty.zhang-fei.001', 'zhang-fei', '光说不算。挑一件你真准备负责的。'),
  dialogue(
    'line.act4.duty.zhang-fei.free',
    'zhang-fei',
    '照你说的去做。外侧有了变化，也由你接着收住。',
  ),
  dialogue('line.act4.duty.player.quiet', 'player', '我去约束随从，把门前的声息压下来。'),
  dialogue('line.act4.duty.player.perimeter', 'player', '我检查马匹和外围，留出回程通路。'),
  dialogue('line.act4.duty.player.hold', 'player', '我守在原位，不探、不问，也不让人靠近。'),

  narration(
    'line.act4.incident.quiet.001',
    '两个年轻从者低声争起谁去背风处歇脚，声音一高，附近几人也跟着转头。',
  ),
  narration(
    'line.act4.incident.perimeter.001',
    '一匹马被林中落枝惊到，缰绳绷紧，后蹄踩向湿滑路沿。',
  ),
  narration(
    'line.act4.incident.hold.001',
    '童子从门内经过，一名好奇的从者忍不住往前挪，想听清里面的动静。',
  ),
  narration(
    'line.act4.incident.free.001',
    '你的做法让外侧重新动了起来。人、马与山路给出各自的回应，一处小小的不协调正等你收住。',
  ),
  thought(
    'line.act4.incident.player.quiet-hand',
    'player',
    '我先按住争执，不喝骂，只把两人的位置和轮换说清。',
  ),
  dialogue(
    'line.act4.incident.zhang-fei.quiet-hand',
    'zhang-fei',
    '没惊动旁人，也把话说开了。记住，人多时先稳住领头的。',
  ),
  thought(
    'line.act4.incident.player.quiet-split',
    'player',
    '我把几人分成两组：一组照看马具，一组移到背风处，让争执自然散开。',
  ),
  dialogue('line.act4.incident.zhang-fei.quiet-split', 'zhang-fei', '会给人找事做，比一味压着强。'),
  thought(
    'line.act4.incident.player.lead-horse',
    'player',
    '我侧身贴近马颈，放松缰绳，把它缓缓牵回平地。',
  ),
  dialogue(
    'line.act4.incident.zhang-fei.lead-horse',
    'zhang-fei',
    '手稳。若只顾使蛮劲，它早把人踢翻了。',
  ),
  thought(
    'line.act4.incident.player.check-trail',
    'player',
    '我先让旁人拉开距离，再清掉落枝，确认路沿没有第二处松塌。',
  ),
  dialogue(
    'line.act4.incident.zhang-fei.check-trail',
    'zhang-fei',
    '先看清再动，也省得同一处再出事。',
  ),
  thought(
    'line.act4.incident.player.stop-servant',
    'player',
    '我用手势把那人叫回，提醒他守住刘备交代的外侧位置。',
  ),
  dialogue(
    'line.act4.incident.zhang-fei.stop-servant',
    'zhang-fei',
    '拦得及时。好奇心若越过军令，迟早害人。',
  ),
  thought(
    'line.act4.incident.player.reposition',
    'player',
    '我不声张，只调整马匹和从者的位置，让门前自然空出一段距离。',
  ),
  dialogue('line.act4.incident.zhang-fei.reposition', 'zhang-fei', '没把小事闹大，也守住了线。'),
  dialogue(
    'line.act4.incident.zhang-fei.free',
    'zhang-fei',
    '这办法是你自己出的，结果也接住了。俺也去记下。',
  ),

  dialogue('line.act4.awakens.narration.001', 'servant-boy', '先生已经醒了，正在整衣。'),
  narration(
    'line.act4.awakens.narration.002',
    '孔明出迎。众从者仍留在外侧，只看见刘备随他进入草堂。',
  ),
  dialogue(
    'line.act4.awakens.zhang-fei.001',
    'zhang-fei',
    '人总算醒了。守住这里，里面的事别胡乱打听。',
  ),

  dialogue(
    'line.act4.counsel.narration.001',
    'liu-bei',
    '汉室倾颓，奸臣窃命。我欲伸大义于天下，却智术浅短，愿先生开示安定之策。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.001',
    'zhuge-liang',
    '曹操已有北方与天子之势，不可仓促争锋；孙氏据有江东，可为外援。',
  ),
  narration(
    'line.act4.counsel.narration.002',
    '孔明把天下分成彼此牵制的力量：北方、江东，以及仍可立足的荆益。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.002',
    'zhuge-liang',
    '若得荆、益，修政安民，联吴抗曹；待天下有变，再分路进取。',
  ),
  narration(
    'line.act4.counsel.narration.003',
    '这不是一条立刻取胜的奇计，而是一条先立足、再等待天下变化的长路。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.003',
    'zhuge-liang',
    '将军若能内修政理、外结孙权，则大业可图，汉室可兴。',
  ),
  dialogue(
    'line.act4.counsel.narration.004',
    'liu-bei',
    '先生之言，使备如拨云雾而见青天。还望先生出山相助。',
  ),

  narration(
    'line.act4.departure.narration.001',
    '草堂重新开门时，天色已经偏西。刘备命关羽、张飞入拜，孔明约定次日同归新野。',
  ),
  narration(
    'line.act4.departure.narration.002',
    '人马重新收拢。史书会记住孔明出山；张飞记住的，却是眼前这名亲卫方才说过和做过的事。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.reliable',
    'zhang-fei',
    '你说要把眼前办稳，后来也没乱。回程还有一件事，照旧做实。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.steady',
    'zhang-fei',
    '话不多，位置倒守住了。往后再看你能不能一直这样。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.repairing',
    'zhang-fei',
    '先前附和得快，后头总算没添乱。俺记着前后两件事，不替你抹平。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.wary',
    'zhang-fei',
    '“很久以后”那句话，俺还没信。可你今天办的事是真的——两笔账，分开记。',
  ),
  system('line.act4.departure.system.001', '后世所记：刘备第三顾得见孔明，孔明应允出山。'),
  system(
    'line.act4.departure.system.002',
    '你的亲历：你在外侧守令、回应张飞，并处理了一次门外的小状况。',
  ),

  system('line.act4.context.leading', '你醒来后，已被历史嵌入为刘备帐下一名没有留名的亲卫。'),
  system('line.act4.context.intent-unknown', '你还没有回应张飞。'),
  system('line.act4.context.intent-order', '你承认他的担忧，同时重申刘备的命令。'),
  system('line.act4.context.intent-duty', '你把争论转向自己能负责的外侧事务。'),
  system('line.act4.context.intent-reserve', '你拒绝在未亲见时评断孔明。'),
  system('line.act4.context.intent-echo', '你附和了张飞的不满，后来用行动收住影响。'),
  system('line.act4.context.intent-silence', '你选择沉默，张飞仍把它当作一种回应。'),
  system('line.act4.context.intent-future', '你声称来自后世；张飞只记住了这个说法，并未相信它。'),
  system('line.act4.context.intent-ask', '你反问等待是否值得，张飞把问题推回你的行动。'),
  system('line.act4.context.intent-free', '张飞听见并记住了你亲口说出的那句话。'),
  system('line.act4.context.duty-pending', '你尚未选定外侧职责。'),
  system('line.act4.context.duty-quiet', '你负责约束随从声息。'),
  system('line.act4.context.duty-perimeter', '你负责检查人马与外围。'),
  system('line.act4.context.duty-hold', '你负责守位并阻止旁人靠近。'),
  system('line.act4.context.duty-free', '你按自己说出的办法照看外侧。'),
  system('line.act4.context.trailing', '刘备与孔明的完整私谈不属于你的亲历。'),
] as const;
