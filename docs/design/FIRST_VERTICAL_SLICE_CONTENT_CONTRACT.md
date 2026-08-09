# 首个纵向切片内容实现契约 v0.2

- 状态：已确认，进入实现
- 内容版本：`draft-003`
- 范围：原著第三顾启程 → 门首张飞AI互动 → 隆中对私谈 → 孔明出山
- 上游：`SOURCE_OF_TRUTH.md`、`PLAYER_ROLE.md`、`FIRST_VERTICAL_SLICE_PROPOSAL.md`

## 1. 唯一内容真值

本契约替代v0.1的“获准递书、匿名山中客、身份揭晓、封缄手卷”内容包。旧场景、动作、事实和记忆ID不再可达，也不能重新解释为第三顾内容；它们只作为`draft-002`墓碑保留在兼容性测试和迁移说明中。

本轮不改`GameState v2`或`SaveEnvelope v2`结构。`draft-002`存档必须被运行时识别为不兼容原型存档，玩家可以删除并新建`draft-003`存档；不能静默丢弃旧选择后继续。

## 2. 历史与角色不变量

| 不变量           | 实现要求                                                         |
| ---------------- | ---------------------------------------------------------------- |
| 刘备亲自三顾     | 玩家只是“引从者”中的帐下亲卫，不成为刘关张三人之一               |
| 刘备独入阶下候醒 | 玩家留在门首，不看见内院完整过程                                 |
| 张飞提出纵火     | 作为固定过场发生，不由玩家触发或阻止                             |
| 关羽再三劝住     | 固定因果，不改写成玩家劝止、通报或给张飞派任务                   |
| 草庐无火         | `fact.act4.no-fire=true`是固定事实，不是路线奖励                 |
| 孔明自然醒来     | AI和玩家行动不得提前叫醒孔明                                     |
| 屏人促席         | 隆中对是刘备与孔明私谈；现实玩家可看过场，角色知识不自动获得全文 |
| 孔明出山         | 固定节点；AI不可决定或拒绝该节点                                 |

## 3. 场景与节拍

| 场景ID                            | 入口与主要内容                                               | 玩家动作                                    | 出口               |
| --------------------------------- | ------------------------------------------------------------ | ------------------------------------------- | ------------------ |
| `scene.act4.third-visit-approach` | 新春、斋戒、半里下马、遇诸葛均、玩家受命门首当值             | `action.act4.approach.take-gate-duty`       | `gate-watch`       |
| `scene.act4.gate-watch`           | 刘备独入；固定过场说明张飞放火之言已由关羽劝住，关张退回门外 | 固定意图或自由输入→候选→确认                | `gate-duty`        |
| `scene.act4.gate-duty`            | 张飞已经听见玩家确认表达，要求看玩家实际怎么做               | 三种职责内行动择一                          | `kongming-awakens` |
| `scene.act4.kongming-awakens`     | 刘备继续等候一时辰，孔明自然醒来，玩家仍在门外               | `action.act4.wait.continue-to-awakening`    | `private-counsel`  |
| `scene.act4.private-counsel`      | 叙礼、屏人、隆中对固定过场；明确角色知识边界                 | `action.act4.counsel.continue-to-departure` | `departure-echo`   |
| `scene.act4.departure-echo`       | 孔明应允出山、关张入拜；张飞回收玩家表达与履职               | 无，切片完成                                | 完成               |

所有可保存场景都必须有唯一呈现阶段。AI等待、意图候选、草稿和逐字回复是运行时会话状态，不进入`GameState.sceneId`。

## 4. 稳定动作与意图

### 4.1 动作

```text
action.act4.approach.take-gate-duty

action.act4.zhangfei.confirm-order
action.act4.zhangfei.confirm-guard-duty
action.act4.zhangfei.confirm-reserve-judgment
action.act4.zhangfei.confirm-echo-impatience

action.act4.gate.keep-followers-quiet
action.act4.gate.check-horses-and-perimeter
action.act4.gate.hold-position

action.act4.wait.continue-to-awakening
action.act4.counsel.continue-to-departure
```

四个`confirm-*`动作必须使用`GameAction.type="confirm_intent"`并同时携带各自`ActionId`与允许的`IntentId`。同一意图不能配错动作；自由输入候选不能绕过动作—意图白名单。

### 4.2 意图

| IntentId                                 | 玩家可见确认复述                                         | 影响上限                                       |
| ---------------------------------------- | -------------------------------------------------------- | ---------------------------------------------- |
| `intent.zhangfei.restate-lord-order`     | 我明白三将军是替主公不平，但主公既命等候，我们便先守令。 | 张飞认为玩家知道主从分寸                       |
| `intent.zhangfei.redirect-to-guard-duty` | 不争先生名实，先把外围、马匹和随从看住，别让主公再分心。 | 张飞认为玩家会把不满转成行动                   |
| `intent.zhangfei.reserve-judgment`       | 我没亲见孔明，不敢断他的本事；眼下只守好门首。           | 张飞认为玩家知道判断边界                       |
| `intent.zhangfei.echo-impatience`        | 我也觉得主公不必再等，愿把这份不满直说出来。             | 形成失言记忆；不得改变固定链，可由后续履职补救 |

固定按钮和AI候选使用同一组显示复述。AI不得自行生成第五种规则意图。

## 5. 确认事实

```text
fact.act4.third-visit-started
fact.act4.player-at-gate
fact.act4.fire-threat-restrained-by-guanyu
fact.act4.no-fire
fact.act4.confirmed-zhangfei-intent
fact.act4.gate-duty-action
fact.act4.gate-duty-completed
fact.act4.kongming-awoke-naturally
fact.act4.player-remained-outside-counsel
fact.act4.private-counsel-completed
fact.act4.kongming-agreed-to-serve
fact.act4.zhangfei-memory-echoed
```

初始状态只建立玩家身份和例行亲卫职责。固定事实也必须由真实领域事件按场景顺序写入，不能一次性预装整个结局。

## 6. 人物记忆与评价

### 6.1 张飞记忆

确认意图产生：

- `memory-semantic.zhangfei-heard-player-intent`
- 话题：`topic.zhangfei.concern-for-lord`、`topic.player.command-discipline`
- 张飞亲历，来源必须是本次`player-intent-confirmed`领域事件。

门首行动产生：

- `memory-semantic.zhangfei-observed-gate-duty`
- 话题：`topic.player.gate-reliability`
- 张飞亲历，来源必须是本次`gate-duty-completed`领域事件。

离场回收产生：

- `memory-semantic.zhangfei-echoed-third-visit`
- 关系为对前述记忆的`supplements`；不得用AI逐字回应作为唯一来源。

### 6.2 评价

评价维度：`evaluation.zhangfei.player-composure`

```text
evaluation-level.zhangfei.unproven
evaluation-level.zhangfei.steady
evaluation-level.zhangfei.reliable
evaluation-level.zhangfei.repairing
```

规则：

- 确认前三种守分意图后只形成`steady`候选，不立即得到最高评价；
- 确认`echo-impatience`形成失言记忆，评价暂不高于`unproven`；
- 任何三种门首行动都能完成职责；守分表达与行动一致时可到`reliable`；
- 失言后完成职责只到`repairing`，张飞承认行动但保留观察；
- AI成功、失败或具体措辞不能改变档位。

## 7. 玩家职责与知识

角色：`role.liu-bei-household-guard`

职责：

- `duty.routine-guard`：常驻；
- `duty.third-visit-gate-watch`：进入首场后获得，完成门首行动后移除；
- `duty.return-escort-rear-watch`：仅可靠路线在门首行动后写入为尚待履行的新职责，切片末由张飞明确交代“回程后队跟着我”；不得提前标记为已履行。

玩家知识必须包括自己亲历的门首职责、确认表达和行动。玩家默认不知道张飞在内院对关羽说出的完整放火原话，只能从关张退回、现场声息和随后张飞主动提及的有限内容获知其不满。现实玩家看到的固定过场必须标为叙事层，不据此给角色添加知识。

隆中对同理：现实玩家可以阅读经典对谈的固定过场，但`fact.act4.private-counsel-completed`只证明私谈发生；玩家知识只记录“主公与孔明完成密谈、孔明应允出山”，不记录完整战略细节。后续若需要玩家理解战略，必须由刘备转述、军令或地图内容另行授予。

## 8. 自由输入与AI管线

### 8.1 分类请求

只在`gate-watch`开放自由输入，UI体验上限280个中文字符，公共资源保护上限不得高于4096 UTF-16码元。请求白名单只包含：

- 当前章节、幕、场景和`speakerId=zhang-fei`；
- 四个允许意图及玩家可见说明；
- 玩家本轮原文；
- 张飞已知的固定公开事实；
- 不得泄露的内容和输出长度上限。

响应只能是一个允许的候选`IntentId`、有限置信标签和确认复述。确认复述不得增加玩家原文中不存在的威胁、承诺或事实。候选只进入会话态；玩家点击确认前不派发领域动作。

### 8.2 表达请求

确认意图并成功保存后，运行时根据领域`aiCue`请求张飞表达。请求只可见：

- 已确认意图；
- 已允许公开的场景事实；
- 张飞已有相关结构化记忆；
- 本轮玩家原文（仅当前会话存在时）；
- 声音、字数与禁止项。

响应只允许一条张飞台词、有限情绪标签和白名单事实引用。网关必须先聚合并严格校验供应商完整结果，再向浏览器发送安全文本分块；浏览器校验终帧、请求ID和聚合文本一致后才把该表达视为完成。分块只影响呈现，不写领域状态。

### 8.3 失败与迟到

- 分类失败：保留草稿，固定意图仍可用；
- 表达失败：显示与已确认意图对应的固定张飞回应；
- 取消或迟到：不得覆盖新槽位、新序号、新场景或固定降级后的当前表达；
- AI重试复用`RequestId`，领域命令不重放；
- AI三种模式必须得到相同`GameState`、事件、评价、职责和场景出口。

## 9. 内容包与玩家安全投影

`ChapterContentBundle schemaVersion: 2`继续使用，`contentVersion`升为`draft-003`；呈现清单升为schema v2，显式声明页面模板、进度、目标、公开人物卡与媒体槽。呈现清单仍负责稳定顺序、条件变体、选项和重载重建，不拥有规则。

玩家安全视图需要新增：

- 当前模板：opening、narrative、dialogue或report；
- 明确的媒体槽ID与占位状态；
- 当前可见人物卡：称呼、表面身份、关系表现、最多三条已知事项和知识边界；
- 当前目标；
- 张飞AI交互能力、固定降级和会话状态由runtime/controller另行组合，不暴露完整`GameState`、内部事实、评价或变体ID。

UI不得根据sceneId字符串自行拼人物资料、目标、媒体或结果解释。所有显示映射进入结构化内容与运行时安全投影。

## 10. 固定文本功能包

每个允许意图至少提供：

1. 玩家确认复述；
2. 张飞确认后的标准回应；
3. 三种门首行动后的即时回应；
4. 切片末的跨场景回声；
5. `repairing`路线的体面收束。

固定文本与AI文本表达同一个已经确认的语义上限。AI不能比固定文本多承诺关系、职责或未来行为。

## 11. 人物声音

- 张飞：直、急、护兄、重行动；不是只会暴怒的笑料，也不会因亲卫一句话突然服软或称兄道弟。
- 关羽：克制、讲次序；固定劝止不由玩家替代。
- 刘备：求贤礼数坚定；不把玩家召入私谈证明参与感。
- 诸葛亮：核心问策使用固定创作与原著锚点；AI不临场改写其出山决定。
- 旁白：明确区分现实玩家看到的叙事层和角色亲历，避免知识串线。

## 12. 验收

1. 任意路线都满足`fire-threat-restrained-by-guanyu=true`、`no-fire=true`、`kongming-awoke-naturally=true`和`kongming-agreed-to-serve=true`；
2. 玩家无法在关羽劝止之前插入动作，也无法因自由输入改变固定链；
3. 未确认自由输入不产生领域事件；候选意图不在白名单、请求/响应未知字段或越界引用均被拒绝；
4. 张飞确认意图、观察履职和末场回收具有真实领域事件与可追溯记忆；
5. 重复命令、新命令重放一次性动作和重载均不重复记忆；
6. 玩家知识不包含隆中对完整私谈；
7. disabled、mock、live成功、断网、超时、取消、非法响应和迟到响应都能完成切片；
8. 正式UI按C“明朗绘册”方向呈现人物、职责、已知事实、AI状态和右侧彩签，不复制dev-studio代码或内部ID。
