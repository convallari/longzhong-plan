# 六幕运行时声音全覆盖清单（2026-08-31）

## 1. 结论与权威位置

当前玩家包共有 66 项可追溯音频：58 项 WAV 事件音效/有限声景与 8 项 M4A 背景音乐。全部拥有稳定资产 ID、明确触发、分层音量、冷却、循环策略和静默降级。浏览器首次指针或键盘操作解锁后，封面、目录、六幕现场、幕间、等待、系统抽屉、暂停与尾声均有持续音乐；事件音效仍只由稳定动作和状态触发，不靠随机轮播填充时间。全配音与未来小游戏音效不在本批范围。

> **2026-12-23 素材替换更新：** 负责人试听后否定旧程序化 BGM/音效，当前运行时已改用 `materials/audio/generated/2026-12-23_ai-replacement-candidates/` 中的 8 首长曲 M4A 与 24 个音效/环境母版；58 个非音乐 cue 复用这些母版并由构建脚本自动增益、淡变。稳定 ID、cue 路由、设置持久化和小游戏独立音频策略不变。幕次封面等页内主推进按钮使用 `uiConfirm` 短木触确认音；标签、选择、恢复、取消和删除也分别使用木质轻叩/低闷收束母版，只有书页边角的上一页/下一页操作使用 `pageTurn` 纸张声。第一次仅拆分回调后，通用纸感母版仍被听成翻页，因此 2026-12-23 二次替换为 `sfx-ui-wood-tap.wav` 与 `sfx-ui-wood-dismiss.wav`，负责人试听后确认“可以了”。同日已在 `5175` Web + `8789` AI 网关的真实开局中抽验 BGM、环境音、按钮音源请求、音量持久化和暂停恢复；完整六幕切幕交叉淡化仍需后续真实流程覆盖。当前运行时来源与增益以 `tools/audio/runtime-audio-manifest.json` 和 `tools/audio/build-ai-replacement-20261223.mjs` 为准；下文来源表保留 2026-08-31 批次的历史语义与原件溯源，其中运行时文件名扩展名、来源缩写和增益列不再表示当前播放文件。

- 完整语义清单：`apps/game-web/src/audio/audio-catalog.ts`
- cue 到稳定 ID：`apps/game-web/src/audio/audio-cues.ts`
- 世界事件、成长和稀疏氛围规划：`apps/game-web/src/audio/campaign-audio-transition.ts`
- 连续音乐状态路由：`apps/game-web/src/audio/campaign-music.ts`
- 系统动作实际触发：`apps/game-web/src/use-act3-world-session.ts`
- 当前运行时来源与增益：`tools/audio/runtime-audio-manifest.json`
- 当前可复现替换构建：`tools/audio/build-ai-replacement-20261223.mjs`
- 2026-12-23 替换母版：`materials/audio/generated/2026-12-23_ai-replacement-candidates/`
- 2026-08-31 历史运行时构建：`tools/audio/build-runtime-audio.mjs`
- 同事 0828 原件：`materials/audio/deliveries/2026-08-28_sfx-delivery/`
- 项目自制源文件：`materials/audio/generated/2026-08-31_full-coverage/`
- 听感覆盖自制源文件：`materials/audio/generated/2026-08-31_perceptual-coverage/`
- 全程音乐自制源文件：`materials/audio/generated/2026-08-31_continuous-music/`
- 玩家文件：`apps/game-web/public/assets/audio/`

每项运行时配置的权威位置如下：稳定 ID、文件名、用途、运行时音量、冷却、循环与降级在`audio-catalog.ts`；cue 映射在`audio-cues.ts`；来源与处理增益在`runtime-audio-manifest.json`；音乐状态路由在`campaign-music.ts`；事件触发在`campaign-audio-transition.ts`、`app.tsx`和`use-act3-world-session.ts`；生成规格、时长、接缝与 SHA-256 在三份生成目录 README。本文件记录来源、唯一语义和全局混音，不复制易漂移的机器参数。

下表来源缩写：`D07` 为 `materials/audio/deliveries/2026-08-07_sfx-delivery/`，`D17` 为 `materials/audio/deliveries/2026-08-17_sfx-delivery/`，`D28` 为同事 0828 原件归档，`G31A` 为第一批项目生成目录，`G31P` 为听感覆盖生成目录，`G31M` 为全程音乐生成目录。

## 2. 66 项完整来源与触发清单

| 稳定 ID                                | 运行时文件                        | 来源原件                                   |    增益 | 唯一运行时语义                               |
| -------------------------------------- | --------------------------------- | ------------------------------------------ | ------: | -------------------------------------------- |
| `audio.music.cover.v1`                 | `music-cover-scroll.wav`          | `G31M/music-cover-scroll.wav`              |    0 dB | 封面、目录、载入、阻塞页持续音乐             |
| `audio.music.act1.v1`                  | `music-act1-watchful.wav`         | `G31M/music-act1-watchful.wav`             |    0 dB | 第一幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.act2.v1`                  | `music-act2-farewell.wav`         | `G31M/music-act2-farewell.wav`             |    0 dB | 第二幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.act3.v1`                  | `music-act3-seeking.wav`          | `G31M/music-act3-seeking.wav`              |    0 dB | 第三幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.act4.v1`                  | `music-act4-cottage.wav`          | `G31M/music-act4-cottage.wav`              |    0 dB | 第四幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.act5.v1`                  | `music-act5-command.wav`          | `G31M/music-act5-command.wav`              |    0 dB | 第五幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.act6.v1`                  | `music-act6-bowang.wav`           | `G31M/music-act6-bowang.wav`               |    0 dB | 第六幕及幕内等待、附页、暂停持续音乐         |
| `audio.music.epilogue.v1`              | `music-epilogue-ink.wav`          | `G31M/music-epilogue-ink.wav`              |    0 dB | 小传成文后的尾声持续音乐                     |
| `audio.ui.click.soft.v1`               | `ui-click-soft.wav`               | `D07/01按钮.wav`                           |    0 dB | 可操作控件确认、输入模式                     |
| `audio.ui.click.wood.v1`               | `ui-click-wood.wav`               | `D07/01按钮木片声.wav`                     |  +10 dB | 合上书册附页                                 |
| `audio.ui.error.soft.v1`               | `ui-error-soft.wav`               | `G31A/ui-error-soft.wav`                   |    0 dB | 运行错误、离线阻止、非法删除、外部记录变化   |
| `audio.ui.recovered.v1`                | `ui-recovered.wav`                | `G31A/ui-recovered.wav`                    |    0 dB | 冻结页重新检查成功、失败现场重试成功         |
| `audio.ui.pause.v1`                    | `ui-pause.wav`                    | `G31A/ui-pause.wav`                        |    0 dB | 世界安全暂停完成                             |
| `audio.ui.resume.v1`                   | `ui-resume.wav`                   | `G31A/ui-resume.wav`                       |    0 dB | 世界恢复完成                                 |
| `audio.ui.paper-tab.v1`                | `ui-paper-tab.wav`                | `G31P/ui-paper-tab.wav`                    |    0 dB | 志册分类、条目与原文展开                     |
| `audio.ui.modal-open.v1`               | `ui-modal-open.wav`               | `G31P/ui-modal-open.wav`                   |    0 dB | 删除记录确认纸条展开                         |
| `audio.ui.cancel.soft.v1`              | `ui-cancel-soft.wav`              | `G31P/ui-cancel-soft.wav`                  |    0 dB | 取消确认、收合原文                           |
| `audio.ui.action-start.v1`             | `ui-action-start.wav`             | `G31P/ui-action-start.wav`                 |    0 dB | 新建、提交、重试、删除等异步操作已受理       |
| `audio.ui.record-select.v1`            | `ui-record-select.wav`            | `G31P/ui-record-select.wav`                |    0 dB | 选择一卷记录开始续写                         |
| `audio.command.confirmed.v1`           | `command-confirmed.wav`           | `D07/02重大选择-鼓点1.wav`                 |   +6 dB | 已提交的部署或将领服令                       |
| `audio.book.page.light.v1`             | `book-page-light.wav`             | `D07/07翻开人物志04.wav`                   |   +4 dB | 玩家翻页或普通跨幕；明确禁止低频“咚”声       |
| `audio.book.open.v1`                   | `book-open.wav`                   | `D07/04打开书卷2.wav`                      |   +2 dB | 新记录成功建立                               |
| `audio.record.brush.v1`                | `record-brush.wav`                | `D07/05保存-毛笔收峰.wav`                  |  +12 dB | 玩家原话写盘、刘备留书                       |
| `audio.record.seal.v1`                 | `record-seal.wav`                 | `D07/05保存-印章落下.wav`                  |    0 dB | 幕记成功冻结                                 |
| `audio.record.load.v1`                 | `record-load.wav`                 | `G31A/record-load.wav`                     |    0 dB | 存档成功打开且现场可见                       |
| `audio.record.delete.v1`               | `record-delete.wav`               | `G31A/record-delete.wav`                   |    0 dB | 非当前存档删除成功                           |
| `audio.response.complete.v1`           | `response-complete.wav`           | `G31A/response-complete.wav`               |    0 dB | AI 回应完成且没有更高语义事件音              |
| `audio.growth.advance.v1`              | `growth-advance.wav`              | `G31A/growth-advance.wav`                  |    0 dB | 新提交指标证据 `delta > 0`                   |
| `audio.growth.cost.v1`                 | `growth-cost.wav`                 | `G31A/growth-cost.wav`                     |    0 dB | 新提交指标证据 `delta < 0`                   |
| `audio.journal.unlock.v1`              | `journal-unlock.wav`              | `G31A/journal-unlock.wav`                  |    0 dB | 新稳定 `journalEntries[].entryId` 出现       |
| `audio.intel.received.v1`              | `intel-received.wav`              | `D07/06获得军情.wav`                       |    0 dB | 伪书、来敌、阵势、荐贤等已提交军情           |
| `audio.character.open.jade.v1`         | `character-open-jade.wav`         | `D07/07翻开人物志-玉佩轻响.wav`            |    0 dB | 打开原文或志册附页                           |
| `audio.achievement.unlock.v1`          | `achievement-unlock.wav`          | `D07/08功业解锁.wav`                       |    0 dB | 孔明出山、小传完成等公开成就                 |
| `audio.judgment.favorable.v1`          | `judgment-favorable.wav`          | `D07/09判断有利.wav`                       |  +10 dB | 幕记重试成功                                 |
| `audio.judgment.unfavorable.v1`        | `judgment-unfavorable.wav`        | `D07/10判断不利.wav`                       |    0 dB | 幕结算未能正常成文                           |
| `audio.transition.wind.v1`             | `transition-wind.wav`             | `D07/11普通场景转场-风声.wav`              |   +8 dB | 进入二顾风雪村舍的一次性氛围                 |
| `audio.transition.important.v1`        | `transition-important.wav`        | `D07/12重要场景转场1.wav`                  |   +6 dB | 第六幕等明确重要跨幕                         |
| `audio.choice.tension.1.v1`            | `tension-choice-1.wav`            | `D28/battle-event-choice-tension-01.wav`   |    0 dB | 决定三顾历史节点                             |
| `audio.choice.tension.2.v1`            | `tension-choice-2.wav`            | `D28/battle-event-choice-tension-02.wav`   |   -3 dB | 关羽约束张飞历史节点                         |
| `audio.transition.act1-to-act2.v1`     | `transition-act1-to-act2.wav`     | `G31P/transition-act1-to-act2.wav`         |    0 dB | 第一幕至第二幕五秒动画同步声景               |
| `audio.transition.act2-to-act3.v1`     | `transition-act2-to-act3.wav`     | `G31P/transition-act2-to-act3.wav`         |    0 dB | 第二幕至第三幕五秒动画同步声景               |
| `audio.transition.act3-to-act4.v1`     | `transition-act3-to-act4.wav`     | `G31P/transition-act3-to-act4.wav`         |    0 dB | 第三幕至第四幕五秒动画同步声景               |
| `audio.transition.act4-to-act5.v1`     | `transition-act4-to-act5.wav`     | `G31P/transition-act4-to-act5.wav`         |    0 dB | 第四幕至第五幕五秒动画同步声景               |
| `audio.transition.act5-to-act6.v1`     | `transition-act5-to-act6.wav`     | `G31P/transition-act5-to-act6.wav`         |    0 dB | 第五幕至第六幕五秒动画同步声景               |
| `audio.scene.curtain-wind.v1`          | `scene-curtain-wind.wav`          | `D28/scene-curtain-wind-01.wav`            |  +10 dB | 隆中密谈历史节点                             |
| `audio.ambience.mountain-camp.v1`      | `ambience-mountain-camp.wav`      | `D28/battle-ambience-mountain-camp-01.wav` |  +10 dB | 第一幕打开完成后的营寨落点                   |
| `audio.ambience.night-camp.1.v1`       | `ambience-night-camp-1.wav`       | `D28/battle-ambience-night-camp-01.wav`    |  +12 dB | 进入博望备战地点的一次性氛围                 |
| `audio.ambience.night-camp.2.v1`       | `ambience-night-camp-2.wav`       | `D28/battle-ambience-night-camp-02.wav`    |   +7 dB | 第六幕打开完成后的战前落点                   |
| `audio.ambience.cottage.v1`            | `ambience-cottage.wav`            | `G31A/ambience-cottage.wav`                |    0 dB | 进入草庐外的一次性氛围；安静候见事件会压制它 |
| `audio.ambience.xinye-camp.v1`         | `ambience-xinye-camp.wav`         | `G31P/ambience-xinye-camp.wav`             |    0 dB | 第二幕新野营中有限氛围                       |
| `audio.ambience.departure-road.v1`     | `ambience-departure-road.wav`     | `G31P/ambience-departure-road.wav`         |    0 dB | 徐庶离营驿道与二顾归途有限氛围               |
| `audio.ambience.xinye-residence.v1`    | `ambience-xinye-residence.wav`    | `G31P/ambience-xinye-residence.wav`        |    0 dB | 第三幕新野宅中有限氛围                       |
| `audio.ambience.cottage-road.v1`       | `ambience-cottage-road.wav`       | `G31P/ambience-cottage-road.wav`           |    0 dB | 第四幕草庐山路有限氛围                       |
| `audio.ambience.command-tent.v1`       | `ambience-command-tent.wav`       | `G31P/ambience-command-tent.wav`           |    0 dB | 第五幕军帐有限氛围                           |
| `audio.narrative.footstep.1.v1`        | `narrative-footstep-1.wav`        | `D17/battle-step-foot-01.wav`              | +1.5 dB | 一顾、二顾不遇                               |
| `audio.narrative.hoof.1.v1`            | `narrative-hoof-1.wav`            | `D17/battle-step-hoof-01.wav`              |   +4 dB | 徐庶离营、刘备下马                           |
| `audio.narrative.hoof.4.v1`            | `narrative-hoof-4.wav`            | `D17/battle-step-hoof-04.wav`              | +4.5 dB | 博望诱敌主动作                               |
| `audio.narrative.ranged.1.v1`          | `narrative-ranged-1.wav`          | `D17/battle-attack-ranged-01.wav`          |    0 dB | 博望伏击主动作                               |
| `audio.narrative.thrust.2.v1`          | `narrative-thrust-2.wav`          | `D17/battle-attack-thrust-02.wav`          |    0 dB | 赵云破阵                                     |
| `audio.narrative.impact.standard.2.v1` | `narrative-impact-standard-2.wav` | `D17/battle-impact-standard-02.wav`        |    0 dB | 曹仁受挫                                     |
| `audio.narrative.progress.1.v1`        | `narrative-progress-1.wav`        | `D17/battle-event-progress-01.wav`         |    0 dB | 博望公开首胜主反馈                           |
| `audio.narrative.wake-rustle.v1`       | `narrative-wake-rustle.wav`       | `G31A/narrative-wake-rustle.wav`           |    0 dB | 孔明自然醒转                                 |
| `audio.narrative.tactical-map.v1`      | `narrative-tactical-map.wav`      | `G31A/narrative-tactical-map.wav`          |    0 dB | 博望部署的辅助阵图声                         |
| `audio.narrative.battle-signal.v1`     | `narrative-battle-signal.wav`     | `G31A/narrative-battle-signal.wav`         |    0 dB | 博望诱敌的辅助战号                           |
| `audio.narrative.fire-assault.v1`      | `narrative-fire-assault.wav`      | `G31A/narrative-fire-assault.wav`          |    0 dB | 博望伏击与火攻的辅助火势声                   |
| `audio.narrative.victory-sequence.v1`  | `narrative-victory-sequence.wav`  | `G31A/narrative-victory-sequence.wav`      |    0 dB | 博望公开首胜的辅助收束声                     |

## 3. 持续音乐与事件混音规则

- 8 项背景音乐均为 24 秒、`loop: true`；其余 58 项均为`loop: false`。播放器只保留一个目标音乐，换幕或进入尾声时用 1.4 秒交叉淡化，不因等待、打开附页或世界暂停中断。
- 音乐可在浏览器尚未解锁时排队；首次指针或键盘操作后立即开始。浏览器在首次用户操作前禁止自动出声是平台边界，不算运行时漏播。
- 六幕入口和 12 个稳定地点均有显式声音策略；五段幕间动画在玩家点击进入下一幕后立即同步播放各自声景，不等动画结束才发声。
- 任何语义 cue 都会尝试同步解锁浏览器音频；播放器保存最近 32 次`played / locked / disabled / cooldown / unavailable`结果用于本地诊断，不进入存档。
- 有限环境声以 350 毫秒淡入；新环境声以 420 毫秒替换旧环境，军情、命令、判断、转场和叙事主事件以 280 毫秒淡出环境，避免叠满与遮挡。
- 一次世界提交最多播放一个主要事件音和一个明确编排的辅助拟音。若同一提交既有历史节点又改变地点，历史事件优先，环境声不叠加。
- `attractor.act4.liu-bei-waits-alone`不叠加事件音；普通移动、重复投影、无变化更新与读档历史重放也不追加事件音，但持续音乐不中断。
- 成长、志册和回应完成使用提交前后稳定 ID 差异；不得扫描玩家或 AI 的中文文本。新历史事件已经占满两个编排位时，成长提示不再叠加。
- 翻页继续只使用 `book-page-light.wav`。180 Hz 低通 RMS 占全频 RMS 必须小于 0.50，不能回退到鼓点、落印、落物或重翻书“咚”声。
- 背景音乐对缺少持久化音乐字段的新设置以 25% 低音量为默认值，并在首次手势解锁后按当前幕状态播放；玩家可调到 0 或一键静音，已经持久化的显式音量与静音选择优先。效果音量默认为 70%，两者可分别调节。关键信息始终另有文字或视觉反馈，声音播放失败时静默降级，不阻断游戏。

## 4. 来源、权利与验收状态

| 来源批次            | 当前事实                                                                      | 尚未关闭                                       |
| ------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------- |
| 2026-08-07 交付     | 原件归档；14 项精选进入运行时；多数含 Adobe Firefly C2PA 声明                 | 商业授权、16-bit 来源、真峰与最终听感          |
| 2026-08-17 交付     | 同事批次原件归档；7 项重分类为叙事拟音                                        | 商业授权与最终听感                             |
| 2026-08-28 交付     | 同事提供的 6 项逐字节归档，桌面原件与归档 SHA-256 一致                        | 提供方授权凭据、最终相对响度与听感             |
| 2026-08-31 项目生成 | 16 项由仓库脚本从振荡器与确定性噪声原创生成，无外部网络、模型、采样或音频输入 | 项目负责人主观选版、设备与长时间疲劳验收       |
| 2026-08-31 听感覆盖 | 15 项由第二份固定脚本原创生成：5项书册操作、5项幕间声景、5项地点声景          | 项目负责人整体听感、过场同步与设备疲劳验收     |
| 2026-08-31 全程音乐 | 8 项由第三份固定脚本原创生成：封面、六幕与尾声各一条24秒无缝循环音乐          | 项目负责人曲风、重复疲劳、设备与长时间混音验收 |

当前自动门禁能证明文件、来源、增益、稳定路由、生产调用、最低活动能量、非削波和翻页低频限制；不能证明“最有沉浸感”或“发行听感已经接受”。项目负责人试听结论仍是最终主观验收证据。

## 5. 当前不制作项

- 全配音：仍不制作，继续保留字幕与静音接口。
- 未来小游戏动作全套：当前六幕 Web 版无小游戏入口，旧战斗候选不为消耗素材而误播。
- 无稳定历史、地点或系统动作 ID 的生成对白逐句拟音：不做关键词配音，也不随机轮播候选。
