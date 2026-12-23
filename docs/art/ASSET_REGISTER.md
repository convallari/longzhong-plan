# 资产需求登记表 v0.1

本表追踪资产需求，而不是把现有文件自动宣布为终稿。详细字段遵守`ASSET_BRIEF_STANDARD.md`，正式制作使用`ASSET_REQUEST_TEMPLATE.md`。

## 当前登记

| 需求包ID                               | 范围                                                 | 当前状态                         | 进入“可制作”的前置条件                                                                                       | 现有参考                                                                   |
| -------------------------------------- | ---------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `ui.core.visual-system`                | 书册/翻页意象、颜色、字体、图标、纹理                | V3已接入                         | 四视口实机验收与项目负责人主观确认                                                                           | `docs/design/UI_VISUAL_TOKENS_V3.md`                                       |
| `art.ui.chapter-start-title`           | 六幕目录开屏水墨题字，4200×1800 PNG                  | Web已接入                        | 完整显示题字，不使用场景图的封面裁切规则；发行前复核权利                                                     | `apps/game-web/public/assets/art/lz_chapter_start_title_v001.png`          |
| `art.first-batch.20260807`             | 新野序言、徐庶送别、卧龙岗晴/雪四张成品图            | 已交付                           | 已并入七图运行时验收，不再单独委托                                                                           | `docs/art/SIX_ACT_RUNTIME_ASSET_ACCEPTANCE_2026-08-13.md`                  |
| `art.chapter.minimum-seven`            | 首批六幕叙事成品图7张；全部已经交付                  | Web已接入                        | 发行前复核权利与最终包；作为后续页面优先复用基线                                                             | `docs/art/SIX_ACT_RUNTIME_ASSET_ACCEPTANCE_2026-08-13.md`                  |
| `art.act1.bamen-formation`             | 第一幕验阵：完整八门阵势与可核验现场                 | Web已接入                        | 开发版使用负责人2026-08-29明确追加的AI衍生图；不得标注或暗示正确入口，发行前复核书页观感、内容与权利         | `docs/art/AI_DERIVED_ACT1_FORMATION_ASSET_PROCESSING_2026-08-29.md`        |
| `art.act5.bowang-deployment`           | 第五幕部署：诱敌、两翼伏兵、信号与撤路阵图           | Web已接入                        | 开发版使用本次明确授权的AI衍生图；发行前复核实际书页观感、内容与权利                                         | `docs/art/AI_DERIVED_ACT5_FORMATION_ASSET_PROCESSING_2026-08-28.md`        |
| `art.act6.bowang.environment`          | 第六幕入幕：战前林道、芦苇、伏击与退路空间           | Web已接入                        | 开发版使用本次明确授权的AI生成图；发行前由负责人复核实际书页观感、内容与权利                                 | `docs/art/AI_DERIVED_ASSET_PROCESSING_2026-08-28.md`                       |
| `art.campaign.coverage.20260829`       | 六幕主线翻页、重要场景变化与幕末回顾共31张新图       | Web已接入                        | 31项稳定ID与3840×1152运行时JPEG已接入；发行前逐幕复核画面、人物连续性、权利与最终采用范围                    | `docs/art/AI_DERIVED_CAMPAIGN_IMAGE_COVERAGE_2026-08-29.md`                |
| `act.scene.backgrounds`                | 旧六幕场景背景候选包                                 | 已收敛                           | 按本轮页面逐项判断；不得从旧候选包批量恢复                                                                   | `docs/art/SIX_ACT_MINIMUM_ART_PLAN.md`                                     |
| `act.key.illustrations`                | 旧历史节点、情感高潮和回报插图候选包                 | 已收敛                           | 仅不可替代页面可另立稳定ID；不恢复分支图和结果变体                                                           | `docs/art/SIX_ACT_MINIMUM_ART_PLAN.md`                                     |
| `character.portraits`                  | 人物志人物卡肖像                                     | Web已接入                        | 首批接入刘备、徐庶、诸葛亮、关羽、张飞、赵云、孙乾；其余人物使用姓名占位，发行前复核权利                     | `docs/art/CHARACTER_PORTRAIT_RUNTIME_INTAKE_2026-08-27.md`                 |
| `art.first-slice.third-visit`          | 旧第三顾切片隆中外景与张飞半身候选                   | 已撤销                           | 当前第三幕复用卧龙岗晴/雪；不制作张飞专属半身图                                                              | `docs/art/SIX_ACT_MINIMUM_ART_PLAN.md`                                     |
| `transition.animation`                 | 推衍、转场和关键过场动画                             | 暂不制作                         | 当前静态图与程序转场足够；未来重开须单独冻结范围                                                             | `materials/art/animation/`仅作参考                                         |
| `minigame.combat.visuals`              | 未来小游戏单位、场景、VFX与反馈                      | 本轮退出                         | 当前六幕Web版无小游戏入口、占位或资产；未来须重新立项                                                        | ADR-0014                                                                   |
| `audio.delivery.20260807`              | UI、书册、判断、转场与雷雨音效36项原件               | 已归档                           | 14项进入当前Web精选集；其余保留原件，发行前继续关闭授权、16-bit来源与听感风险                                | `docs/art/SIX_ACT_RUNTIME_ASSET_ACCEPTANCE_2026-08-13.md`                  |
| `audio.delivery.20260828`              | 同事提供的营寨、抉择与帷幕声6项原件                  | 已归档                           | 6项逐字节归档并进入开发版运行时；发行前补提供方授权凭据与负责人最终试听                                      | `materials/audio/deliveries/2026-08-28_sfx-delivery/README.md`             |
| `audio.generated.20260831`             | 系统、成长、草庐与博望缺口16项项目自制音效           | Web已接入                        | 固定脚本、种子和参数可复现，无外部音频输入；发行前仍需负责人主观选版和设备试听                               | `materials/audio/generated/2026-08-31_full-coverage/README.md`             |
| `audio.generated.perceptual.20260831`  | 书册高频操作、五段幕间与五段地点声景15项项目自制音效 | Web已接入                        | 固定脚本、种子和参数可复现；无外部输入；发行前仍需负责人整体听感、同步与设备疲劳试听                         | `materials/audio/generated/2026-08-31_perceptual-coverage/README.md`       |
| `audio.generated.music.20260831`       | 旧版封面、六幕与尾声8项程序化循环背景音乐            | 已被替换并归档                   | 负责人试听否定旧素材；原件与生成脚本保留，当前运行时不再引用                                                 | `materials/audio/generated/2026-08-31_continuous-music/README.md`          |
| `audio.generated.replacement.20261223` | 8首长曲BGM与24个历史风格音效/环境母版                | 首轮试听与5175真实AI环境抽验通过 | 58个非音乐稳定cue复用母版；构建脚本统一增益、淡变并生成manifest与SHA-256；完整六幕重复感和切幕仍需续验       | `materials/audio/generated/2026-12-23_ai-replacement-candidates/README.md` |
| `audio.ui.core`                        | UI确认、书册、存档、错误、恢复、成长和志册反馈       | Web已接入                        | 66项运行时清单统一稳定ID、分层音量、冷却、循环、停止与静默降级；当前音效来自2026-12-23替换批次，系统页可试听 | `docs/art/AUDIO_FULL_COVERAGE_2026-08-31.md`                               |
| `audio.world.ambience`                 | 六幕入口与稳定地点的有限环境氛围                     | Web已接入                        | 当前使用庭院、道路、军营三类生成母版；新场景或主事件淡出旧氛围，普通移动和独候留白，全部不循环               | `docs/art/AUDIO_FULL_COVERAGE_2026-08-31.md`                               |
| `audio.narrative.foley.20260817`       | 旧版步行、马蹄、箭矢、突刺、命中与战况推进叙事音     | 已被替换并归档                   | 当前叙事cue使用2026-12-23生成拟音母版；旧交付件保留用于溯源，稳定cue与触发规则不变                           | `materials/audio/deliveries/2026-08-17_sfx-delivery/`                      |
| `audio.combat.layers`                  | 未来小游戏动作、命中、技能、清屏和结算音效           | 本轮退出                         | 除上述7项已重分类叙事副本外，其余战斗素材不进入玩家构建；未来小游戏重新立项后另行冻结                        | `materials/audio/deliveries/2026-08-17_sfx-delivery/`                      |
| `audio.music.chapter`                  | 封面、六幕与尾声持续背景音乐                         | 首轮试听与5175真实AI环境抽验通过 | 当前为8首M4A长曲、循环播放、1.4秒交叉淡化与独立音量；新设置BGM默认25%，持久化选择优先；完整六幕切幕待续验    | `docs/art/AUDIO_FULL_COVERAGE_2026-08-31.md`                               |
| `audio.voice.chapter`                  | 旁白或角色配音                                       | 暂不制作                         | 后续重新确认配音范围、字幕与预算                                                                             | 保留台词ID和字幕接口                                                       |

开屏题字接收记录：原始交付名为`【开始页面备用】.png`，4200×1800，SHA-256为`2EECA58BA9327146A9022AE073ED711058DFF3E1DB1C53FE9B93B4E96B03025C`；运行时文件保持原始像素与内容不变。

## 首批成品委托规则

`art.chapter.minimum-seven`继续作为7张外部成品的历史交付基线，不再作为相邻主线翻页的优先复用规则。2026-08-29负责人明确要求每次主线翻页都有新图片、重要场景变化同步换图；`art.campaign.coverage.20260829`因此补入31张可追踪的AI衍生开发运行时图。人物直接台词仍主要由书页排版与说话人标记承担，不为每次AI回复、自由分支或每个小动作无限生成图片；本批接入也不自动取得发行终稿状态。

31项稳定资产ID、逐图用途与文件名不在总表重复展开，统一登记在`AI_DERIVED_CAMPAIGN_IMAGE_COVERAGE_2026-08-29.md`第3节；其内容声明由`packages/chapter-content/src/campaign-media/act1.ts`至`act6.ts`驱动，运行时不得另建无登记ID的图片硬编码。

七张成品均已到达原始交付目录。博望运行时只使用无后缀金色暮景文件；`(2)`版本保留原件但不进入运行时。各文件实际像素、裁切和截图门禁见`SIX_ACT_RUNTIME_ASSET_ACCEPTANCE_2026-08-13.md`。

监督者提出可以尽早确定插图需求；美术实际工作方式是按正式要求一次性交付成品。因此当前采用“逐项冻结、一次委托”：

- `docs/art/EARLY_ART_REQUESTS_2026-08.md`只在内部追踪候选和阻塞项，不直接作为美术制作单；
- 每张图必须先冻结插入位置、实际版式、像素尺寸、格式、裁切和简要画面内容；
- 风格由美术依据独立风格标准处理，正式交接不重复描述；
- 不向美术发送不确定需求，不要求草图或色稿，也不以“以后能改”接受返工风险。

## 登记规则

- 状态为“待……”的项目不是已冻结需求，不得交给美术制作成品。
- UI自行设计不等于UI所需图标、纹理、动画和音效无需需求单；它们仍按本表管理。
- 现有参考仅用于提取经过确认的氛围、构图或内容线索，不决定最终UI和交互。
- 分支自由度不等于分支插图数量。场景母版、人物状态、裁切、光色和代码原生图优先复用；只有不可替代的历史节点、情感高潮或玩法反馈才新增专属插图。
- 每个包进入“可制作”前拆出稳定资产ID、负责人、规格、验收和版本；简单同类资源可以继续保留为一个包。
- 程序可在正式资源到位前使用占位资产，但占位必须可识别，且不得被误标为最终交付。
- 外部美术只按图片和视频交付；需要分层或遮罩时提前要求分别导出，不把工程文件作为依赖。
- AI/工具处理后的衍生资源必须关联原始交付件、处理记录和人工复核，不能覆盖原件。
