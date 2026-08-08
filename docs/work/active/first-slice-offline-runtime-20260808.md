# L2任务简报：首切片离线运行时与可玩壳

- 日期：2026-08-08
- 分支：`feat/first-slice-offline-runtime-20260808`
- 起始提交：`190f2ec feat(domain): 建立首切片确定性规则`
- 任务ID：`first-slice-offline-runtime-20260808`

## 玩家价值

把已经冻结的结构化内容、确定性规则和Save v2接成首个可保存、退出、重载和继续的离线切片，并在不复制规则真值的前提下提供正式玩家入口。第一个用户审核点是F3主路径的真实浏览器试玩，而不是代码评审。

## 权威来源

- `docs/product/SOURCE_OF_TRUTH.md`
- `docs/architecture/ARCHITECTURE.md`
- `docs/architecture/INTERFACES.md`
- ADR-0002、ADR-0003、ADR-0005、ADR-0007、ADR-0008
- `docs/design/UI_FOUNDATION.md`
- `docs/design/UI_GRAYBOX_SPEC.md`
- `docs/design/UI_VISUAL_TOKENS_V1.md`
- `docs/design/FIRST_VERTICAL_SLICE_CONTENT_CONTRACT.md`
- `docs/design/FIRST_VERTICAL_SLICE_SCRIPT_V0_1.md`

## 范围

本阶段先完成：

1. 让`scene.act3.receipt-only`、`scene.act3.slice-checkpoint`和`scene.act4.identity-reveal`成为可保存、可重载的领域位置，并增加明确展示推进动作；
2. 在`chapter-content`内建立版本化首切片呈现清单，明确每个状态阶段的入口台词、条件变体和选项集，不让UI按台词ID命名猜测顺序；
3. 建立`packages/game-runtime`，严格解析外部动作，串行调用领域规则，以“写盘成功后才发布新状态”的方式接Save v2；
4. 提供内存SavePort、选项动作构造、领域验证后的可用选项投影和重载/幂等/写失败测试；
5. 用户确认UI框架ADR后，再建立`apps/game-web`的最小书册可玩壳、浏览器验收和截图。

明确不做：在线AI、小游戏、博望坡指标、正式资产、音频、Steam/Electron、社区、发布和Save v3。

## 已发现缺口与处理

- Save v2足以持久化现有领域状态，不需要升级契约或迁移。
- 当前三个内容场景不会成为`GameState.sceneId`，其中换幕检查点明确要求保存与重载。按现有权威语义补领域“继续”动作，不把呈现游标塞进Save，也不依赖UI临时状态。
- `ContentScene.lineIds`是归属清单，不是播放步骤。内容包升级为Schema v2并增加独立版本的同包呈现清单；同步把首切片内容版本升为`draft-002`，不为尚无正式存档的`draft-001`保留并行入口。
- 当前根TypeScript门禁不包含`apps/**/*.ts`；实际建立玩家入口时必须纳入类型检查或提供等价应用门禁。

## 验收条件

- 三个展示场景能从状态恢复，重载后不会跳过或重复领域效果；
- 当前可用选项只通过领域纯函数探测，不在runtime/UI复制规则条件；
- `intent`内容选项生成`confirm_intent(ActionId + IntentId)`，其余生成`choose`；
- 有效动作先成功写Save再发布状态，写失败保留旧状态；并发动作按调用顺序串行；
- 相同CommandId重试、新CommandId重放动作和JSON重载后的幂等语义保持不变；
- 内容版本、章节、场景、幕或存档结构不兼容时显式拒绝；
- 完整门禁、应用构建、浏览器F3主路径、1280×720和1920×1080截图通过；
- 用户最终只需审核可发现性、人物连续性、职责时序、书册舒适度和是否愿意继续。

## 已确认的UI框架决定

项目负责人已确认采用React + Vite；ADR-0008记录该决定。首版只使用React本地状态，不引入路由、全局状态或组件库，并继续由`FirstSliceRuntimeView`作为玩家安全边界。

## 已完成的运行时地基

- 三个原本无法恢复的呈现节点已经进入领域状态，并由三个稳定继续动作推进；
- 内容包升级为Schema v2、`draft-002`，呈现清单按声明顺序选择入口文本、条件变体和选项；
- 前情页只从玩家知识来源选择程序、路遇与复命摘要，缺少来源时拒绝投影；
- 玩家视图不暴露完整`GameState`、phase ID、内部职责ID或内部评价variant ID，并显式区分等待选择、普通完成和封缄职责完成；内容包已经声明角色显示名、公开职责说明和玩家知识前情映射；
- 最近一次动作反馈可从`consumedActionIds`重建，写盘后刷新不会跳过材料确认、人物回应或隆中对门外过场；
- 离线自由输入只暴露本地草稿与固定意图降级能力，不写入存档；
- `FirstSliceRuntime`已经实现新建、加载、玩家安全槽位摘要、删除、严格动作解析、单实例串行、先写盘后发布和写失败回滚；
- 可达状态图测试会遍历全部首切片分支，验证每个可达状态都能投影、重载等价且只暴露领域接受的动作。

## 已完成的玩家入口

- `apps/game-web`已经建立React + Vite + TypeScript正式玩家壳，根类型检查、边界检查和`npm run verify`会覆盖生产构建；
- 浏览器存档以环境命名空间隔离，严格迁移/解析Save v2；会话级Web Lock只允许一个写入窗口，不支持Web Locks或锁被占用时失败关闭；
- 玩家页面只消费运行时安全视图，提供章节目录、继续/删除、书册场景、当前职责、玩家已知前情、存档退出和本地自由表达草稿；
- 写盘失败保留旧画面并以原CommandId重试；玩家明确返回目录时丢弃这次未写入的待重试动作，避免它跨存档上下文生效；
- 边界检查会解析裸workspace包名，Vite生产构建还会检查实际模块图，拒绝`dev-studio`、测试和夹具进入玩家包；
- 无相见路线在真实浏览器试玩中发现并修复了错误的相见复命选项；领域层现在只接受如实报告收讫，UI不持有路线分支；
- 生产预览已走通F3完整路线，并在收讫、换幕和身份揭晓节点验证刷新后恢复；第二标签页会被只读阻断；1280×720、1920×1080和2560×1080截图无关键操作溢出。

`game-web`只能消费运行时已经投影的角色、公开职责、前情和槽位场景标题，不允许读取内部ID或自行拼接第二套显示映射。当前单写入者方案不宣称跨窗口自动合并；若未来要求多窗口同时写入，再单独设计版本化条件写和冲突策略。
