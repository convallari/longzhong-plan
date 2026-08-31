# 六幕运行时音效全覆盖清单（2026-08-31）

## 1. 结论与权威位置

当前玩家包共有 43 项可追溯 WAV，全部拥有稳定资产 ID、明确触发、目录音量、冷却、非循环策略和静默降级。这里的“全覆盖”指当前六幕 Web 版已经存在的系统动作、公开成长反馈和已冻结主线历史节点均有明确声音策略；不代表背景音乐、配音或未来小游戏音效已经制作。

- 完整语义清单：`apps/game-web/src/audio/audio-catalog.ts`
- cue 到稳定 ID：`apps/game-web/src/audio/audio-cues.ts`
- 世界事件、成长和稀疏氛围规划：`apps/game-web/src/audio/campaign-audio-transition.ts`
- 系统动作实际触发：`apps/game-web/src/use-act3-world-session.ts`
- 运行时来源与增益：`tools/audio/runtime-audio-manifest.json`
- 可复现运行时构建：`tools/audio/build-runtime-audio.mjs`
- 同事 0828 原件：`materials/audio/deliveries/2026-08-28_sfx-delivery/`
- 项目自制源文件：`materials/audio/generated/2026-08-31_full-coverage/`
- 玩家文件：`apps/game-web/public/assets/audio/`

下表来源缩写：`D07` 为 `materials/audio/deliveries/2026-08-07_sfx-delivery/`，`D17` 为 `materials/audio/deliveries/2026-08-17_sfx-delivery/`，`D28` 为同事 0828 原件归档，`G31` 为项目 0831 程序生成源目录。

## 2. 43 项完整来源与触发清单

| 稳定 ID                                | 运行时文件                        | 来源原件                                   |    增益 | 唯一运行时语义                               |
| -------------------------------------- | --------------------------------- | ------------------------------------------ | ------: | -------------------------------------------- |
| `audio.ui.click.soft.v1`               | `ui-click-soft.wav`               | `D07/01按钮.wav`                           |    0 dB | 可操作控件确认、输入模式                     |
| `audio.ui.click.wood.v1`               | `ui-click-wood.wav`               | `D07/01按钮木片声.wav`                     |  +10 dB | 合上书册附页                                 |
| `audio.ui.error.soft.v1`               | `ui-error-soft.wav`               | `G31/ui-error-soft.wav`                    |    0 dB | 运行错误、离线阻止、非法删除、外部记录变化   |
| `audio.ui.recovered.v1`                | `ui-recovered.wav`                | `G31/ui-recovered.wav`                     |    0 dB | 冻结页重新检查成功、失败现场重试成功         |
| `audio.ui.pause.v1`                    | `ui-pause.wav`                    | `G31/ui-pause.wav`                         |    0 dB | 世界安全暂停完成                             |
| `audio.ui.resume.v1`                   | `ui-resume.wav`                   | `G31/ui-resume.wav`                        |    0 dB | 世界恢复完成                                 |
| `audio.command.confirmed.v1`           | `command-confirmed.wav`           | `D07/02重大选择-鼓点1.wav`                 |   +6 dB | 已提交的部署或将领服令                       |
| `audio.book.page.light.v1`             | `book-page-light.wav`             | `D07/07翻开人物志04.wav`                   |   +4 dB | 玩家翻页或普通跨幕；明确禁止低频“咚”声       |
| `audio.book.open.v1`                   | `book-open.wav`                   | `D07/04打开书卷2.wav`                      |   +2 dB | 新记录成功建立                               |
| `audio.record.brush.v1`                | `record-brush.wav`                | `D07/05保存-毛笔收峰.wav`                  |  +12 dB | 玩家原话写盘、刘备留书                       |
| `audio.record.seal.v1`                 | `record-seal.wav`                 | `D07/05保存-印章落下.wav`                  |    0 dB | 幕记成功冻结                                 |
| `audio.record.load.v1`                 | `record-load.wav`                 | `G31/record-load.wav`                      |    0 dB | 存档成功打开且现场可见                       |
| `audio.record.delete.v1`               | `record-delete.wav`               | `G31/record-delete.wav`                    |    0 dB | 非当前存档删除成功                           |
| `audio.response.complete.v1`           | `response-complete.wav`           | `G31/response-complete.wav`                |    0 dB | AI 回应完成且没有更高语义事件音              |
| `audio.growth.advance.v1`              | `growth-advance.wav`              | `G31/growth-advance.wav`                   |    0 dB | 新提交指标证据 `delta > 0`                   |
| `audio.growth.cost.v1`                 | `growth-cost.wav`                 | `G31/growth-cost.wav`                      |    0 dB | 新提交指标证据 `delta < 0`                   |
| `audio.journal.unlock.v1`              | `journal-unlock.wav`              | `G31/journal-unlock.wav`                   |    0 dB | 新稳定 `journalEntries[].entryId` 出现       |
| `audio.intel.received.v1`              | `intel-received.wav`              | `D07/06获得军情.wav`                       |    0 dB | 伪书、来敌、阵势、荐贤等已提交军情           |
| `audio.character.open.jade.v1`         | `character-open-jade.wav`         | `D07/07翻开人物志-玉佩轻响.wav`            |    0 dB | 打开原文或志册附页                           |
| `audio.achievement.unlock.v1`          | `achievement-unlock.wav`          | `D07/08功业解锁.wav`                       |    0 dB | 孔明出山、小传完成等公开成就                 |
| `audio.judgment.favorable.v1`          | `judgment-favorable.wav`          | `D07/09判断有利.wav`                       |  +10 dB | 幕记重试成功                                 |
| `audio.judgment.unfavorable.v1`        | `judgment-unfavorable.wav`        | `D07/10判断不利.wav`                       |    0 dB | 幕结算未能正常成文                           |
| `audio.transition.wind.v1`             | `transition-wind.wav`             | `D07/11普通场景转场-风声.wav`              |   +8 dB | 进入二顾风雪村舍的一次性氛围                 |
| `audio.transition.important.v1`        | `transition-important.wav`        | `D07/12重要场景转场1.wav`                  |   +6 dB | 第六幕等明确重要跨幕                         |
| `audio.choice.tension.1.v1`            | `tension-choice-1.wav`            | `D28/battle-event-choice-tension-01.wav`   |    0 dB | 决定三顾历史节点                             |
| `audio.choice.tension.2.v1`            | `tension-choice-2.wav`            | `D28/battle-event-choice-tension-02.wav`   |   -3 dB | 关羽约束张飞历史节点                         |
| `audio.scene.curtain-wind.v1`          | `scene-curtain-wind.wav`          | `D28/scene-curtain-wind-01.wav`            |  +10 dB | 隆中密谈历史节点                             |
| `audio.ambience.mountain-camp.v1`      | `ambience-mountain-camp.wav`      | `D28/battle-ambience-mountain-camp-01.wav` |  +10 dB | 第一幕打开完成后的营寨落点                   |
| `audio.ambience.night-camp.1.v1`       | `ambience-night-camp-1.wav`       | `D28/battle-ambience-night-camp-01.wav`    |  +12 dB | 进入博望备战地点的一次性氛围                 |
| `audio.ambience.night-camp.2.v1`       | `ambience-night-camp-2.wav`       | `D28/battle-ambience-night-camp-02.wav`    |   +7 dB | 第六幕打开完成后的战前落点                   |
| `audio.ambience.cottage.v1`            | `ambience-cottage.wav`            | `G31/ambience-cottage.wav`                 |    0 dB | 进入草庐外的一次性氛围；安静候见事件会压制它 |
| `audio.narrative.footstep.1.v1`        | `narrative-footstep-1.wav`        | `D17/battle-step-foot-01.wav`              | +1.5 dB | 一顾、二顾不遇                               |
| `audio.narrative.hoof.1.v1`            | `narrative-hoof-1.wav`            | `D17/battle-step-hoof-01.wav`              |   +4 dB | 徐庶离营、刘备下马                           |
| `audio.narrative.hoof.4.v1`            | `narrative-hoof-4.wav`            | `D17/battle-step-hoof-04.wav`              | +4.5 dB | 博望诱敌主动作                               |
| `audio.narrative.ranged.1.v1`          | `narrative-ranged-1.wav`          | `D17/battle-attack-ranged-01.wav`          |    0 dB | 博望伏击主动作                               |
| `audio.narrative.thrust.2.v1`          | `narrative-thrust-2.wav`          | `D17/battle-attack-thrust-02.wav`          |    0 dB | 赵云破阵                                     |
| `audio.narrative.impact.standard.2.v1` | `narrative-impact-standard-2.wav` | `D17/battle-impact-standard-02.wav`        |    0 dB | 曹仁受挫                                     |
| `audio.narrative.progress.1.v1`        | `narrative-progress-1.wav`        | `D17/battle-event-progress-01.wav`         |    0 dB | 博望公开首胜主反馈                           |
| `audio.narrative.wake-rustle.v1`       | `narrative-wake-rustle.wav`       | `G31/narrative-wake-rustle.wav`            |    0 dB | 孔明自然醒转                                 |
| `audio.narrative.tactical-map.v1`      | `narrative-tactical-map.wav`      | `G31/narrative-tactical-map.wav`           |    0 dB | 博望部署的辅助阵图声                         |
| `audio.narrative.battle-signal.v1`     | `narrative-battle-signal.wav`     | `G31/narrative-battle-signal.wav`          |    0 dB | 博望诱敌的辅助战号                           |
| `audio.narrative.fire-assault.v1`      | `narrative-fire-assault.wav`      | `G31/narrative-fire-assault.wav`           |    0 dB | 博望伏击与火攻的辅助火势声                   |
| `audio.narrative.victory-sequence.v1`  | `narrative-victory-sequence.wav`  | `G31/narrative-victory-sequence.wav`       |    0 dB | 博望公开首胜的辅助收束声                     |

## 3. 混音与留白规则

- 所有 43 项均为 `loop: false`。8 秒环境声只在明确场景进入或入幕完成时播放一次，不循环，不把背景音填满全部时间。
- 一次世界提交最多播放一个主要事件音和一个明确编排的辅助拟音。若同一提交既有历史节点又改变地点，历史事件优先，环境声不叠加。
- `attractor.act4.liu-bei-waits-alone` 明确保持静音；普通移动、重复投影、无变化更新与读档历史重放也保持静音。
- 成长、志册和回应完成使用提交前后稳定 ID 差异；不得扫描玩家或 AI 的中文文本。新历史事件已经占满两个编排位时，成长提示不再叠加。
- 翻页继续只使用 `book-page-light.wav`。180 Hz 低通 RMS 占全频 RMS 必须小于 0.50，不能回退到鼓点、落印、落物或重翻书“咚”声。
- 默认效果音量为 70%，可一键静音。关键信息始终另有文字或视觉反馈，声音播放失败时静默降级，不阻断游戏。

## 4. 来源、权利与验收状态

| 来源批次            | 当前事实                                                                      | 尚未关闭                                 |
| ------------------- | ----------------------------------------------------------------------------- | ---------------------------------------- |
| 2026-08-07 交付     | 原件归档；14 项精选进入运行时；多数含 Adobe Firefly C2PA 声明                 | 商业授权、16-bit 来源、真峰与最终听感    |
| 2026-08-17 交付     | 同事批次原件归档；7 项重分类为叙事拟音                                        | 商业授权与最终听感                       |
| 2026-08-28 交付     | 同事提供的 6 项逐字节归档，桌面原件与归档 SHA-256 一致                        | 提供方授权凭据、最终相对响度与听感       |
| 2026-08-31 项目生成 | 16 项由仓库脚本从振荡器与确定性噪声原创生成，无外部网络、模型、采样或音频输入 | 项目负责人主观选版、设备与长时间疲劳验收 |

当前自动门禁能证明文件、来源、增益、稳定路由、生产调用、最低活动能量、非削波和翻页低频限制；不能证明“最有沉浸感”或“发行听感已经接受”。项目负责人试听结论仍是最终主观验收证据。

## 5. 当前不制作项

- 背景音乐：用户已确认不需要填满全程；本轮不新增循环配乐。
- 全配音：仍不制作，继续保留字幕与静音接口。
- 未来小游戏动作全套：当前六幕 Web 版无小游戏入口，旧战斗候选不为消耗素材而误播。
- 无稳定历史、地点或系统动作 ID 的生成对白逐句拟音：不做关键词配音，也不随机轮播候选。
