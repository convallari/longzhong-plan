# 六幕主线31张AI衍生插图处理记录

- 日期：2026-08-29
- 状态：开发运行时已接入；内容、审美与权利等待项目负责人发行前复核
- 触发：负责人要求所有主线翻页显示新图片、重要场景变化同步换图，并要求整体风格统一
- 生成工具：Codex内置ImageGen，逐图`generate`；第四幕私谈图追加一次`edit`
- 模型/版本：工具未向调用端公开，不作推断
- 原始生成件：`materials/art/deliveries/2026-08-29_campaign-image-coverage/sources/`
- 运行时衍生件：`apps/game-web/public/assets/art/lz_act??_*_v001.jpg`

## 1. 统一风格与生成边界

所有生成调用都使用同一公共约束：明亮而克制的东汉历史绘卷感，半写实人物与自然材质，细密墨线、柔和矿物色、可信汉末服装器物；沿用本幕既有验收图的季节、人物造型与光色；横向叙事构图，中央书脊安全区不放脸、手、文字、地图关键信息或决定性动作；不出现文字、题签、UI、水印、现代物件、奇幻法术、血腥特写，也不把无名亲卫画成居中英雄。

每幕使用既有运行时PNG制作只读预览参考：第一幕以新野与八门阵图为基准，第二幕以徐庶送别图为人物基准，第三幕以隆中晴/雪图为地点基准，第四幕追加孔明出山图作人物基准，第五幕以博望部署图作地形与色调基准，第六幕以博望环境/公开首胜图作战场进程基准。参考仅用于风格、人物与场景连续性，不覆盖原件，不进入本批运行时。

## 2. 可复用提示组

以下为调用时提示的规范化记录；每张图都叠加第1节公共约束与对应幕参考图。

| 幕  | 场景提示组                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 一  | 曹仁阵破后在亲随掩护下率残部撤离、赵云有序止追；暮色中军士照料伤员与马匹并收拢器械旗帜。                                                                                                       |
| 二  | 来使沿新野驿道赴城；孙乾与军士核验驿证、马具和信囊；徐庶读伪书而刘备众人克制等候；拂晓营门离别；山路远去后的松下目送。                                                                         |
| 三  | 出发前刘备与随行者整顿礼物马匹；初访草庐无人、童子应门；风雪二访仍不遇；刘备在草庐案前亲笔留书；归途决定第三访；雪融后的两顾回望。                                                             |
| 四  | 晴日第三访入山；出发前再次核对礼数与行装；半里外下马步行；刘备独候阶下；关羽克制张飞躁意；孔明自然醒转；刘备与孔明在草庐私谈天下、地图和案几全部留在左页并清空中央书脊；众人离庐后的空院回望。 |
| 五  | 孔明随刘备进入新野中军；刘备公开授权、关张保留疑虑；斥候呈上夏侯惇来攻军报；军士实地检查干草、油罐、风向、岔路与信号位；关张接令并确认执行；夕阳下各队分路开赴博望。                           |
| 六  | 战前各队接受职责；赵云诱敌且保留退路；林道伏兵、信号和火攻依序发生；黎明战后收拢伤员、器械与受损环境。                                                                                         |

第四幕私谈图的首次生成把地图与案几压到跨页书脊。编辑提示为：保持人物、光线、草庐和整体风格不变，把地图、案几与所有战略信息完整移至左页，中央区域只保留空墙、地面与自然光，确保裁切和书脊不会遮住信息。编辑前文件以`_pre_spine_edit.png`保留。

## 3. 稳定资产清单

| 稳定资产ID                             | 叙事落点         | 运行时文件                                      |
| -------------------------------------- | ---------------- | ----------------------------------------------- |
| `art.act1.caoren-setback`              | 第一幕曹仁受挫   | `lz_act01_caoren_setback_v001.jpg`              |
| `art.act1.recap-aftermath`             | 第一幕幕记       | `lz_act01_recap_aftermath_v001.jpg`             |
| `art.act2.messenger-road`              | 第二幕引入       | `lz_act02_messenger_road_v001.jpg`              |
| `art.act2.verify-messenger`            | 核验来使         | `lz_act02_verify_messenger_v001.jpg`            |
| `art.act2.forged-letter-arrives`       | 伪书抵达         | `lz_act02_forged_letter_arrives_v001.jpg`       |
| `art.act2.xushu-leaves`                | 徐庶离营         | `lz_act02_xushu_leaves_v001.jpg`                |
| `art.act2.recap-after-farewell`        | 第二幕幕记       | `lz_act02_recap_after_farewell_v001.jpg`        |
| `art.act3.prepare-first-visit`         | 初访准备         | `lz_act03_prepare_first_visit_v001.jpg`         |
| `art.act3.first-visit-absence`         | 初访不遇         | `lz_act03_first_visit_absence_v001.jpg`         |
| `art.act3.second-visit-absence`        | 二访不遇         | `lz_act03_second_visit_absence_v001.jpg`        |
| `art.act3.liu-bei-letter`              | 刘备留书         | `lz_act03_liu_bei_letter_v001.jpg`              |
| `art.act3.decide-third-visit`          | 决意三顾         | `lz_act03_decide_third_visit_v001.jpg`          |
| `art.act3.recap-two-visits`            | 第三幕幕记       | `lz_act03_recap_two_visits_v001.jpg`            |
| `art.act4.third-visit-intro`           | 第四幕引入       | `lz_act04_third_visit_intro_v001.jpg`           |
| `art.act4.third-visit-preparation`     | 三顾准备         | `lz_act04_third_visit_preparation_v001.jpg`     |
| `art.act4.dismount-half-li`            | 半里下马         | `lz_act04_dismount_half_li_v001.jpg`            |
| `art.act4.liu-bei-waits-alone`         | 刘备独候         | `lz_act04_liu_bei_waits_alone_v001.jpg`         |
| `art.act4.guan-yu-restrains-zhang-fei` | 关羽劝止张飞     | `lz_act04_guan_yu_restrains_zhang_fei_v001.jpg` |
| `art.act4.kongming-wakes-naturally`    | 孔明自然醒转     | `lz_act04_kongming_wakes_naturally_v001.jpg`    |
| `art.act4.longzhong-private-counsel`   | 草庐私谈         | `lz_act04_longzhong_private_counsel_v001.jpg`   |
| `art.act4.recap-cottage-aftermath`     | 第四幕幕记       | `lz_act04_recap_cottage_aftermath_v001.jpg`     |
| `art.act5.new-command-intro`           | 第五幕引入       | `lz_act05_new_command_intro_v001.jpg`           |
| `art.act5.command-doubts`              | 新军疑虑         | `lz_act05_command_doubts_v001.jpg`              |
| `art.act5.xiahoudun-attacks`           | 夏侯惇来攻       | `lz_act05_xiahoudun_attacks_v001.jpg`           |
| `art.act5.inspect-field`               | 博望实地核验底图 | `lz_act05_inspect_field_v001.jpg`               |
| `art.act5.generals-obey-orders`        | 关张受令         | `lz_act05_generals_obey_orders_v001.jpg`        |
| `art.act5.recap-march-bowang`          | 第五幕幕记       | `lz_act05_recap_march_bowang_v001.jpg`          |
| `art.act6.accept-duty`                 | 第六幕职责承接   | `lz_act06_accept_duty_v001.jpg`                 |
| `art.act6.lure-enemy`                  | 诱敌             | `lz_act06_lure_enemy_v001.jpg`                  |
| `art.act6.ambush-and-fire`             | 伏击与火攻       | `lz_act06_ambush_and_fire_v001.jpg`             |
| `art.act6.recap-dawn-aftermath`        | 第六幕幕记       | `lz_act06_recap_dawn_aftermath_v001.jpg`        |

原始件与运行时件一一同名，以`_source.png`区分；第四幕私谈图另保留一次编辑前版本。目录内共有32个PNG，31个为最终原始件，1个为编辑前留档。

## 4. 运行时处理

1. 保留ImageGen输出的原始PNG，不覆盖、不重新编码。
2. 以画面中心为基准裁到10:3；对构图逐张复核，确保人物脸、手、关键动作和书脊安全区没有被裁掉。
3. 缩放到3840×1152，转为sRGB JPEG，质量90，不写入文字、水印或UI。
4. 31张运行时JPEG合计26,456,413字节；源图与运行时图均由Git LFS管理。
5. 运行时只加载JPEG；处理过程产生的中间PNG不进入仓库。

## 5. 验收与未关闭项

- 技术验收：31个文件均为3840×1152 JPEG；稳定ID、文件路径、每幕唯一开场/幕记、关键场景换图与第五幕阵图底图由离线契约测试覆盖。
- 内容自检：逐幕接续、季节、人物、服装、重要动作和书脊安全区已用原图及10:3运行时联系表检查；第四幕私谈图已因书脊问题编辑一次并重验。
- 体验验收：尚未替代项目负责人的主观审美与完整实机试玩；页面密度、字幕遮挡、人物一致性和每个换图时机仍须在正式预览逐幕复核。
- 权利边界：本批为负责人明确要求下的AI生成开发运行时资产。发行、宣传或对外分发前，仍需负责人确认所用生成服务条款、人物/风格风险和最终采用范围；当前记录不自行宣布发行权利已经关闭。
