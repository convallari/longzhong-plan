# 首个纵向切片内容实现契约 v0.4

- 状态：已确认，进入实现与验收
- 内容版本：`draft-004`
- 内容包：`ChapterContentBundle schemaVersion: 4`
- 呈现清单：`presentation schemaVersion: 5`
- 上游：`SOURCE_OF_TRUTH.md`、ADR-0010、`FIRST_VERTICAL_SLICE_PROPOSAL.md`

## 1. 唯一内容真值

本契约替代`draft-003`固定流程。`draft-004`新增穿越者身份、稳定跨页、上下文交互窗口、通用候选、职责小状况与史页；不复用旧ID表达新语义。`GameState v2`和`SaveEnvelope v2`不变，旧存档显示为不兼容试玩记录。

## 2. 历史与角色不变量

| 不变量       | 实现要求                                                                    |
| ------------ | --------------------------------------------------------------------------- |
| 玩家身份     | `role.time-displaced-household-guard`；没有留名的刘备亲卫，保留残缺后世记忆 |
| 刘备亲自三顾 | 玩家只是原著“引从者”之一，不成为刘关张三人之一                              |
| 外侧候命     | 玩家照看人马、约束声息并候命，不称替草庐守门                                |
| 关羽劝止张飞 | 固定因果；玩家不能抢走或提前阻止名场面                                      |
| 草庐无火     | 固定事实，不是路线奖励                                                      |
| 孔明自然醒来 | 玩家与AI不能提前叫醒                                                        |
| 屏人促席     | 玩家角色不在场；现实玩家通过史页阅读，不获得全文知识                        |
| 孔明出山     | 固定节点；AI不可决定或拒绝                                                  |
| 后世身份声明 | 只写被听见的说法、怀疑记忆和未决事项，不授予NPC未来知识                     |

## 3. 场景与跨页

| 场景                              | 跨页                                                      | 参与                       |
| --------------------------------- | --------------------------------------------------------- | -------------------------- |
| `scene.act4.memory-awakening`     | `spread.act4.memory-awakening`                            | 关键进入                   |
| `scene.act4.third-visit-approach` | `spread.act4.approach-road`                               | 可选观察/询问，随后推进    |
| `scene.act4.outer-order`          | `spread.act4.outer-order`                                 | 接受外侧职责               |
| `scene.act4.zhangfei-question`    | `spread.act4.zhangfei-question`                           | 必须回应或明确沉默         |
| `scene.act4.gate-duty`            | `spread.act4.gate-duty`                                   | 选择/描述一项职责          |
| `scene.act4.gate-incident`        | quiet/perimeter/hold三个条件跨页之一                      | 两种合理处置               |
| `scene.act4.kongming-awakens`     | `spread.act4.kongming-awakens`                            | 固定自然醒并继续           |
| `scene.act4.private-counsel`      | `spread.act4.counsel-balance`、`spread.act4.counsel-road` | 只读史页；玩家角色不能插话 |
| `scene.act4.departure-echo`       | `spread.act4.departure`                                   | 结算完成，无领域动作       |

同一场景内翻页只更新`PresentationCursor schema v1`，不能更改领域序号、事实、记忆或场景。每一跨页还声明`continuityId`与`stay / turn`：门首秩序、张飞质问、职责选择和小状况共享同一连续舞台并原位追加；引入、结算和显著场景/插图变化才翻页。

## 4. InteractionWindow

每个跨页必须声明：

- 稳定`windowId`和`spreadId`；
- 允许模式：`observe / ask / speak / act / continue`的子集；
- 能够听见玩家的说话人；
- 当前稳定`InteractionCandidateId`白名单；
- `optional`或`required`参与；
- 互动后`stay / return / advance`语义；
- 是否允许自由输入，以及有限AI回应次数。

运行时视图只输出允许模式、玩家可见候选、软门槛、自由输入能力和分页状态，不输出window、phase、variant、事实或内部白名单ID。AI不可用时自由输入为不可用，UI必须隐藏提交框。

## 5. 候选与领域动作

### 5.1 行进

- 观察山路：`action.act4.approach.observe-road`；
- 询问为何第三顾：`action.act4.approach.ask-why-third-visit + intent.player.ask-why-third-visit`；
- 继续至草庐外：`action.act4.approach.continue-to-outer-order`。

可选观察和询问留在当前场景，允许玩家随后继续阅读；一次性ActionId防止重复效果。

### 5.2 张飞回应

| 语义           | ActionId                                         | IntentId                                 |
| -------------- | ------------------------------------------------ | ---------------------------------------- |
| 重申刘备命令   | `action.act4.zhangfei.confirm-order`             | `intent.zhangfei.restate-lord-order`     |
| 转向具体职责   | `action.act4.zhangfei.confirm-guard-duty`        | `intent.zhangfei.redirect-to-guard-duty` |
| 保留判断       | `action.act4.zhangfei.confirm-reserve-judgment`  | `intent.zhangfei.reserve-judgment`       |
| 附和不满       | `action.act4.zhangfei.confirm-echo-impatience`   | `intent.zhangfei.echo-impatience`        |
| 明确沉默       | `action.act4.zhangfei.confirm-silence`           | `intent.zhangfei.remain-silent`          |
| 声称来自后世   | `action.act4.zhangfei.confirm-future-origin`     | `intent.zhangfei.claim-future-origin`    |
| 询问是否值得等 | `action.act4.zhangfei.confirm-ask-worth-waiting` | `intent.zhangfei.ask-worth-waiting`      |

固定按钮一击派发；自由文本只由AI推荐当前候选，玩家确认复述后派发同一动作。`claim-future-origin`打开`matter.zhangfei.future-origin-claim`，不得确认任何未来事实。

### 5.3 三职责与六处置

| 职责         | 小状况             | 合理处置动作                                     |
| ------------ | ------------------ | ------------------------------------------------ |
| 约束随从     | 随从争执           | `quiet-calm-by-hand` / `quiet-split-followers`   |
| 检查人马外围 | 马匹受惊、路沿湿滑 | `perimeter-lead-horse` / `perimeter-check-trail` |
| 守位不探     | 从者想靠近探看     | `hold-stop-servant` / `hold-reposition-silently` |

六种方法都能完成当前职责，没有隐藏唯一正确答案。选择差异写入方法事实和张飞记忆；评价主要回收玩家此前表达的分寸：普通路线`reliable`、沉默`steady`、附和后履职`repairing`、后世声明`wary`。

## 6. 记忆、知识与职责

张飞至少形成四段可追溯记忆：

1. 亲历自己提出放火后被关羽再三劝住并回到外侧；
2. 听见玩家的明确回应；
3. 观察玩家选定职责和小状况处置；
4. 离开时回收此前表达与行动。

每段记忆的知识效果必须引用本次真实DomainEvent。后世声明使用专属话题和未决事项；不得把逐字AI对白当唯一真值。

小状况完成后移除临时外侧职责，并按职责授予回程后队秩序、回程通路照看或回程近身位置之一；`repairing`路线允许不授予延续职责，但仍体面完成切片。

## 7. 史页与玩家安全投影

史页条目依次由玩家知识解锁：第三顾启程、关羽劝住张飞、孔明自然醒来、孔明出山。每项包含后世记录和玩家页边亲历；不得提前展示未发生原文。

右侧玩家视图只包含：章节安全摘要、当前目标、公开人物身份与表现出的记忆、活动职责、未决事项、最近反馈、已解锁史页和当前跨页。不得暴露`confirmedFacts`、评价ID、内部职责ID、phase/variant/window或完整GameState。

## 8. AI契约

- 分类：`AiInteractionCandidateRequest/Response v3`，最多280字符，只含当前窗口候选、最小可见事实和当前人物连续性快照；
- 表达：`AiDialogueRequest/Response/Stream v6`，以`confirmed_action / ambient_idle`区分确认行动后的表达与现场停顿，绑定当前`InteractionCandidateId`和人物连续性快照，只允许人物台词、有限情绪、白名单事实引用、可观察反应和不改变事实的短过渡；
- 连续性快照只含人物档案、语气、当前判断、该人物自己的最多12条相关记忆、该人物已知事实和未决事项；不发送完整状态、其他人物秘密或未解锁未来；
- 领域动作先写盘，再生成表达；
- disabled隐藏自由文本；mock、live和固定降级必须产生相同领域状态；
- 超时、取消、断网、非法候选、越权事实、错误人物、错误RequestId或流终帧不一致均拒绝；
- 玩家草稿与AI逐字文本不进入Save v2。
- `ambient_idle`不得携带玩家原文、假称玩家已经回应、派发动作、写盘或自动推进；每个窗口最多一次，固定降级与live遵守相同语义。

## 9. 页面与资产

页面模板为opening、narrative、dialogue、report。正式资产只冻结：隆中外景`wide-10-3`和张飞半身`portrait-2-3`；未交付时使用相同比例占位。隆中对战略关系用代码原生图。

dialogue跨页使用一个人物回合：左页的公开人物锚点同时包含在场形象、姿态和可观察反应，右页依次承接最近结果、人物话语、自由输入与固定建议。自由输入为主要入口，默认建议最多三项；剧情页不得出现“张飞的内心”或内部评价。人物锚点可点击进入人物志，关闭后恢复原跨页、草稿、焦点和滚动位置。

AI可用时固定建议默认收起为“可选方向”，不与自由输入并列铺满右页；单跨页不显示禁用的前后翻页，多跨页只显示当前真正可达方向。固定叙事按累计阅读时长分段出现；人物短台词约`78ms/字`，首句和段落之间留出明显停顿，并始终允许显示全文；减弱动效直接显示全文。正文严格限制在左右页安全区，只有开场跨页媒体可以越过中缝。

右侧四书签`任务 / 人物 / 史页 / 系统`在目录、加载、剧情、抽屉、结算和错误页常驻；无进度时给诚实空状态，不复制章节规则。

## 10. 验收

1. 所有路线固定关羽劝止、无火、孔明自然醒和孔明出山；
2. 可选互动不阻断继续，关键质问必须回应或沉默；
3. 后世声明不增加NPC未来知识；
4. 三职责六处置均可完成并保存方法差异；
5. 同CommandId重试、新CommandId重放一次性ActionId均不重复事实或记忆；
6. 史页只显示已发生且玩家已知节点；
7. 重载恢复领域结果和阅读跨页；坏游标安全回退；
8. AI live/mock/disabled/超时/取消/非法候选均有完整路线；
9. 角色知识不包含隆中对完整私谈；
10. 玩家能从界面复述“我说了什么、做了什么、张飞记住了什么”。
