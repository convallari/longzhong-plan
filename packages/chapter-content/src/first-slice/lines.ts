import { dialogue, narration, system } from './line-builders';

export const FIRST_SLICE_LINES = [
  narration(
    'line.act4.approach.narration.001',
    '隆冬已经过去。新春择定吉日，刘备斋戒三日，熏沐更衣，第三次往卧龙冈去。',
  ),
  narration(
    'line.act4.approach.narration.002',
    '离草庐半里，刘备先下马步行。关羽、张飞随在身后，你与其余从者牵马留后，不越过三人的位置。',
  ),
  narration(
    'line.act4.approach.narration.003',
    '诸葛均说孔明昨晚已经归来。刘备加快脚步，却仍把声息压得很轻。',
  ),
  dialogue(
    'line.act4.approach.liu-bei.001',
    'liu-bei',
    '你守门首。看好马匹与从人，不许喧哗，也不许擅入。',
  ),
  system(
    'line.act4.approach.system.001',
    '当前职责：门首当值。你是同行从者之一，不进入刘备独自候见的位置。',
  ),
  dialogue('line.act4.approach.player.001', 'player', '属下领命。门首以内，不擅进一步。'),
  system('line.act4.context.leading', '第三顾：你随刘备、关羽、张飞来到隆中，在门首当值。'),
  system('line.act4.context.intent-unknown', '表达：你还没有向张飞说出确定意思。'),
  system('line.act4.context.intent-order', '表达：承认张飞的担忧，同时选择先守主公之令。'),
  system('line.act4.context.intent-guard', '表达：不争孔明名实，把不满转成门首守卫行动。'),
  system('line.act4.context.intent-reserve', '表达：没有亲见孔明，不先断其名实。'),
  system('line.act4.context.intent-echo', '表达：曾附和不必再等，需要用后续行动收住影响。'),
  system('line.act4.context.duty-pending', '职责：门首行动尚未完成。'),
  system('line.act4.context.duty-quiet', '履职：约束随从声息，留出安静门道。'),
  system('line.act4.context.duty-perimeter', '履职：核验马匹、山口与回程通路。'),
  system('line.act4.context.duty-hold', '履职：守住门首，不议论草堂主人。'),
  system('line.act4.context.trailing', '知识边界：隆中对私谈不会自动成为你的角色知识。'),

  narration(
    'line.act4.gate.narration.001',
    '童子说先生正在昼寝。刘备不许通报，只命关羽、张飞在门首等候，自己独入草堂阶下侍立。',
  ),
  system(
    'line.act4.gate.system.001',
    '以下是叙事层过场。你的角色仍在门首，不因此知道内院每一句话。',
  ),
  narration(
    'line.act4.gate.narration.002',
    '半晌后，关羽、张飞入内看见刘备仍在侍立。张飞向关羽说要去屋后放火，关羽再三劝住。草庐没有起火。',
  ),
  narration(
    'line.act4.gate.narration.003',
    '刘备回身命二人仍到门外等候。关羽先出来，张飞压着步子跟在后面，脸色比山风还硬。',
  ),
  dialogue(
    'line.act4.gate.zhang-fei.001',
    'zhang-fei',
    '兄长三番屈礼，他倒睡得安稳。你们这些当值的，也觉得这等候法理所当然？',
  ),
  system(
    'line.act4.gate.system.002',
    '你可以选一个明确意思，也可以自由表达。自由输入先由AI提出候选意思，只有你确认后才会成为已经说出口的话。',
  ),
  dialogue(
    'line.act4.gate.player.order',
    'player',
    '三将军是替主公不平，属下明白。只是主公既命等候，我们便先把这道命守住。',
  ),
  dialogue(
    'line.act4.gate.zhang-fei.order',
    'zhang-fei',
    '命令我听得见。你若只会拿兄长压我，算不得本事——且看你能不能把门外看住。',
  ),
  dialogue(
    'line.act4.gate.player.guard-duty',
    'player',
    '先生本事如何，属下不敢空断。主公既在里面等，我们先把马匹、外围和这些人看稳。',
  ),
  dialogue(
    'line.act4.gate.zhang-fei.guard-duty',
    'zhang-fei',
    '这还像句当值的话。西边山口你去看，若有人靠近，先报我知道。',
  ),
  dialogue(
    'line.act4.gate.player.reserve',
    'player',
    '属下没见过孔明，也不敢拿传闻断人。眼下能做的，是不让门首再添乱子。',
  ),
  dialogue(
    'line.act4.gate.zhang-fei.reserve',
    'zhang-fei',
    '倒知道自己没看见什么。那便少说虚话，把眼前的事办实。',
  ),
  dialogue(
    'line.act4.gate.player.echo',
    'player',
    '三将军说得直。主公已经来过三次，再这样候下去，未免太折身份。',
  ),
  dialogue(
    'line.act4.gate.zhang-fei.echo',
    'zhang-fei',
    '你也这般想？嘴上附和容易。兄长叫你守门，你若因此乱了本分，我先问你。',
  ),

  narration(
    'line.act4.duty.narration.001',
    '张飞不再追问孔明，却没有移开目光。你刚才说的分寸，现在要落到门首这点小事上。',
  ),
  dialogue(
    'line.act4.duty.zhang-fei.001',
    'zhang-fei',
    '光说不算。门外这班人、这些马，你挑一处看牢。',
  ),
  dialogue(
    'line.act4.duty.player.quiet',
    'player',
    '属下把人分到篱外两侧，不聚在门前，也不高声说话。',
  ),
  dialogue(
    'line.act4.duty.zhang-fei.quiet',
    'zhang-fei',
    '人多最容易乱。你没靠喝骂压他们，倒也站得住。',
  ),
  dialogue(
    'line.act4.duty.player.perimeter',
    'player',
    '属下去看马缰、山口和回程路，只留一人在近处听唤。',
  ),
  dialogue(
    'line.act4.duty.zhang-fei.perimeter',
    'zhang-fei',
    '去。别追什么高人踪迹，只看你该看的路。',
  ),
  dialogue(
    'line.act4.duty.player.hold',
    'player',
    '属下仍守原位。里面没有传唤，便不探、不问，也不替主人下断语。',
  ),
  dialogue(
    'line.act4.duty.zhang-fei.hold',
    'zhang-fei',
    '你这人话不多。能一直站稳，比临时说得漂亮强。',
  ),

  narration(
    'line.act4.awakens.narration.001',
    '门内始终没有传唤。又过一个时辰，童子才低声说先生醒了；刘备仍不许催促。',
  ),
  system(
    'line.act4.awakens.system.001',
    '眼前所见：关羽已经劝住张飞，草庐无火；刘备继续等候，孔明自然醒来。',
  ),
  narration(
    'line.act4.awakens.narration.002',
    '孔明整衣冠出迎。你与其余从者仍在门外，只看见刘备随他进入草堂。',
  ),

  system(
    'line.act4.counsel.system.001',
    '以下为叙事层展示。刘备已经屏退从人；你的角色不知道完整私谈，只知道主公正在问策。',
  ),
  narration(
    'line.act4.counsel.narration.001',
    '刘备说明汉室倾颓、奸臣窃命，自己想伸大义于天下，却缺少安定局势的方略。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.001',
    'zhuge-liang',
    '曹操已有北方与天子之势，不可仓促争锋；孙氏据有江东，可为外援而不可图取。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.002',
    'zhuge-liang',
    '荆州控扼南北，益州险塞富足。若得其地、修政安民、联吴抗曹，待天下有变，方可分路进取。',
  ),
  narration(
    'line.act4.counsel.narration.002',
    '刘备听见的不是一条奇计，而是一条从立足、用人到等待天下变化的长路。',
  ),
  dialogue(
    'line.act4.counsel.zhuge.003',
    'zhuge-liang',
    '将军若能内修政理、外结孙权，天下有变，则大业可图，汉室可兴。',
  ),
  narration(
    'line.act4.counsel.narration.003',
    '刘备避席致谢，再请孔明出山相助。孔明最终应允；门外的临时应答没有取代这场决定。',
  ),

  narration(
    'line.act4.departure.narration.001',
    '草堂重新开门时，天色已经偏西。刘备命关羽、张飞入拜，孔明收下礼物，约定次日同归新野。',
  ),
  narration(
    'line.act4.departure.narration.002',
    '你收拢马匹与随从。张飞临上马前回头看了你一眼，显然还记得门首那番话。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.reliable',
    'zhang-fei',
    '方才你说要把门外看稳，后来也没乱。回程后队跟着我，别让人踩了田。',
  ),
  system(
    'line.act4.departure.system.reliable',
    '张飞记住了你说到做到；这只是有限的亲卫认可，不是结义或无条件信任。',
  ),
  dialogue(
    'line.act4.departure.zhang-fei.steady',
    'zhang-fei',
    '嘴上知道分寸，脚下也没越线。先这么守着，往后阵上再看。',
  ),
  system('line.act4.departure.system.steady', '张飞形成了“知道守分”的初步判断。'),
  dialogue(
    'line.act4.departure.zhang-fei.repairing',
    'zhang-fei',
    '先前那句附和不中听，好在后头没添乱。你这次算收住了，别当已经过去。',
  ),
  system(
    'line.act4.departure.system.repairing',
    '玩家用行动完成补救；失言没有被抹掉，也没有受到羞辱式惩罚。',
  ),
] as const;
