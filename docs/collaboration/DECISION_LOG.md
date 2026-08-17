# 跨领域决定日志

本文件只做索引和摘要。详细架构理由以ADR为准，完整产品基线以`docs/product/SOURCE_OF_TRUTH.md`为准。

| 日期       | 状态   | 决定                                                                                                             | 依据                                                 |
| ---------- | ------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 2026-08-06 | 已接受 | 新建干净工程，范例工程只读参考                                                                                   | ADR-0001                                             |
| 2026-08-06 | 已接受 | TypeScript/Web优先，并为Electron/Steam保留平台适配层                                                             | ADR-0002                                             |
| 2026-08-06 | 已接受 | 指标、事实、路线和结果由确定性核心拥有，AI只负责表达                                                             | ADR-0003                                             |
| 2026-08-06 | 已接受 | 四套环境共享代码，通过配置、存储和服务适配器隔离                                                                 | ADR-0004                                             |
| 2026-08-06 | 已接受 | 用户源资料统一归入`materials/`，运行时使用处理后资源                                                             | `materials/README.md`                                |
| 2026-08-06 | 已接受 | 人拥有产品、体验和发布最终决定；AI主动实现并提供可复现证据                                                       | `HUMAN_AI_WORKING_AGREEMENT.md`                      |
| 2026-08-06 | 已接受 | 使用L1/L2/L3分级流程，手续随风险增加                                                                             | `docs/development/DEVELOPMENT_FLOW.md`               |
| 2026-08-06 | 已接受 | `main`保持可验证，非平凡任务使用短生命周期分支                                                                   | `docs/development/GIT_WORKFLOW.md`                   |
| 2026-08-06 | 已接受 | 过程文件按永久、生成、临时和任务文档分类清理                                                                     | `docs/maintenance/CLEANUP_POLICY.md`                 |
| 2026-08-07 | 已接受 | UI从信息架构到组件全新设计，旧UI只作为反面问题库                                                                 | ADR-0005                                             |
| 2026-08-07 | 已接受 | 插图、动画和复杂音效先建立可执行资产需求与验收规格                                                               | ADR-0005、`docs/art/`                                |
| 2026-08-07 | 已接受 | 书册/翻页意象保留但完全重设样式，主要操作区偏右                                                                  | `docs/design/UI_FOUNDATION.md`                       |
| 2026-08-07 | 已接受 | 首个切片鼠标键盘优先，可不制作音频但保留字幕与需求接口                                                           | `docs/design/UI_FOUNDATION.md`                       |
| 2026-08-07 | 已接受 | 美术按图片/视频交付，衍生处理保留原件与AI/工具记录                                                               | `docs/art/ASSET_BRIEF_STANDARD.md`                   |
| 2026-08-07 | 已接受 | AI NPC使用结构化完整记忆，跨幕冲突必须有可信逻辑桥接                                                             | ADR-0006                                             |
| 2026-08-07 | 提议   | 先做跨幕纵向切片，再按幕扩展完整章节                                                                             | `PROJECT_EXECUTION_ROADMAP.md`                       |
| 2026-08-07 | 已取代 | 曾通过定期外发的Word审阅稿跟进剧情与插图需求；2026-08-13起不再维护该审阅稿                                       | `docs/product/SOURCE_OF_TRUTH.md`                    |
| 2026-08-07 | 已接受 | 博望坡胜利改为指标、事实、执行与可复现概率共同结算                                                               | `docs/design/CHAPTER_GOALS_AND_OUTCOME.md`           |
| 2026-08-07 | 已接受 | 玩家正式叙事称呼采用“帐下亲卫”，但不宣称为有品秩的正式官名                                                       | `docs/design/PLAYER_ROLE.md`                         |
| 2026-08-07 | 已接受 | 监督者按反馈批次独立审阅；意见须辨认诉求、评估后再落地                                                           | `docs/review/SUPERVISOR_FEEDBACK_WORKFLOW.md`        |
| 2026-08-07 | 已接受 | 用户只描述目标；AI自动登记并行任务、判断范围、隔离与交接                                                         | `docs/development/PARALLEL_TASKS_AND_WORKTREES.md`   |
| 2026-08-07 | 已接受 | 旧范例后端经验只提炼方法，不迁移旧路径、特判和必胜逻辑                                                           | `docs/development/REFERENCE_PROJECT_LESSONS.md`      |
| 2026-08-07 | 已接受 | 美术只接收已冻结的精确成品需求，不发送不确定项或要求草图色稿                                                     | `docs/art/EARLY_ART_REQUESTS_2026-08.md`             |
| 2026-08-07 | 已撤销 | 第三幕可选提前见孔明；该支线因偏离原著行动链于2026-08-08撤销                                                     | `docs/product/SOURCE_OF_TRUTH.md`                    |
| 2026-08-07 | 已接受 | 暂不安排AI最好/中间/最差整章试玩；自动测试聚焦确定性高风险                                                       | `docs/qa/TEST_STRATEGY.md`                           |
| 2026-08-07 | 已接受 | 小游戏独立开发测试；主工程前期只保留宿主与标准结果接口                                                           | `docs/architecture/MINIGAME_INTEGRATION_BOUNDARY.md` |
| 2026-08-07 | 已接受 | 外部人类同事制作插图；项目AI只负责需求、验收、处理与接入                                                         | `docs/product/SOURCE_OF_TRUTH.md`                    |
| 2026-08-07 | 已撤销 | A“清朗册页”曾记录为UI主方向；2026-08-09由负责人明确纠正                                                          | `docs/design/UI_VISUAL_TOKENS_V1.md`                 |
| 2026-08-08 | 已撤销 | 首个切片采用第三幕匿名相见到第四幕回收；固定切片文档已删除                                                       | ADR-0012                                             |
| 2026-08-08 | 已取代 | 首个正式切片曾改为原著第三顾，首个真实AI互动对象为张飞；现由第三幕两顾世界模拟取代                               | ADR-0012                                             |
| 2026-08-08 | 已接受 | AI只提候选意图；玩家确认并由规则保存后，AI才生成人物表达                                                         | ADR-0009                                             |
| 2026-08-09 | 已接受 | C“明朗绘册”为唯一正式UI方向，A仅保留历史对照                                                                     | `docs/design/UI_VISUAL_TOKENS_V2.md`                 |
| 2026-08-09 | 已接受 | 玩家为被历史嵌入的无名亲卫；使用上下文交互窗口与通用候选                                                         | ADR-0010                                             |
| 2026-08-09 | 已接受 | 博望公开首胜固定，玩家局部任务、代价、关系和个人结果可失败                                                       | `docs/design/CHAPTER_GOALS_AND_OUTCOME.md`           |
| 2026-08-09 | 已取代 | 右侧常驻任务、人物、史页、系统；目标与职责合并到任务；2026-08-16由新四签信息架构取代                             | ADR-0010                                             |
| 2026-08-09 | 已取代 | 人物交谈曾按“左页在场反应、右页台词与玩家回应”分配；现由容量顺序规则取代                                         | ADR-0010、`docs/design/UI_FOUNDATION.md`             |
| 2026-08-09 | 已接受 | NPC AI请求携带权威结构化连续性快照，不用聊天记录冒充记忆                                                         | ADR-0006、ADR-0009                                   |
| 2026-08-09 | 已接受 | 首切片用DeepSeek网关适配完成live验收，浏览器仍供应商中立                                                         | ADR-0009、`docs/architecture/INTERFACES.md`          |
| 2026-08-10 | 已取代 | C“明朗绘册”V2作为历史基线保留                                                                                    | `docs/design/UI_VISUAL_TOKENS_V2.md`                 |
| 2026-08-10 | 已接受 | UI升级为V3风格化手绘战记册，标题装帧强表达、长正文保持克制                                                       | `docs/design/UI_VISUAL_TOKENS_V3.md`                 |
| 2026-08-10 | 已接受 | V3取消组件粗黑轮廓，固定显示双向翻页与页码，正文强制避开中缝                                                     | `docs/design/UI_VISUAL_TOKENS_V3.md`                 |
| 2026-08-10 | 已接受 | V3采用连续锁线书脊、书页内嵌插图，并以左右包角承担翻页                                                           | `docs/design/UI_VISUAL_TOKENS_V3.md`                 |
| 2026-08-10 | 已接受 | 双页正文按完整条目分叶，左右各有实体页码，空区域必须让位正文                                                     | `docs/development/PLAYER_FIRST_EXPERIENCE_REVIEW.md` |
| 2026-08-10 | 已接受 | 连续正文按可读容量先填左页，再从下一条完整记录续到右页                                                           | `docs/design/UI_CONTENT_ARCHITECTURE_V1.md`          |
| 2026-08-10 | 已接受 | 连续现场采用紧凑侧栏工作台，正文先填左页再续右页；正式插图保持既有插槽，史页按游标同步，问答候选为不改页码的插卡 | `docs/design/UI_CONTENT_ARCHITECTURE_V1.md`          |
| 2026-08-11 | 已接受 | 新引擎首个正式样例只覆盖第三幕两顾；真实AI事件提案取代第四幕固定剧情、候选分类与固定表达                         | ADR-0012、`docs/product/SOURCE_OF_TRUTH.md`          |
| 2026-08-11 | 已接受 | 问题必须暴露而非兜底：玩家运行时删除Mock、默认动作和预写剧情降级；失败冻结最后有效状态                           | `AGENTS.md`、ADR-0012                                |
| 2026-08-11 | 已接受 | 场景页合并左上角小标题；环境、玩家原话、单一人物回应与后续行动共用一条双页连续记录                               | `docs/design/UI_FOUNDATION.md`                       |
| 2026-08-13 | 已接受 | 不再维护独立的监督者设计审阅稿及Word版本；反馈处理流程保留，有效结论只进入产品真值、ADR、设计规范和资产登记      | `AGENTS.md`、`docs/product/SOURCE_OF_TRUTH.md`       |
| 2026-08-16 | 已接受 | 右侧四签改为原文、目标、志册、系统；原文按已发生节点解锁，志册合并人物志与亲历幕记                               | ADR-0010、`docs/design/UI_FOUNDATION.md`             |
| 2026-08-16 | 已接受 | 每幕先显示图文引入；现场页和独立插图页都采用图文并茂版式，缺正式图时保留可见占位                                 | `docs/design/UI_CONTENT_ARCHITECTURE_V1.md`          |
| 2026-08-16 | 已接受 | 已交付七张图改为优先复用基线而非全章硬上限；新增图先登记稳定ID，版式冻结后再交美术                               | `docs/art/SIX_ACT_MINIMUM_ART_PLAN.md`               |
| 2026-08-16 | 已接受 | 保持暖色书皮，以皮革、页层、页边和拙朴框线强化实体书质感，不整体改为蓝色                                         | `docs/design/UI_VISUAL_TOKENS_V3.md`                 |
| 2026-08-17 | 已接受 | 幕记与最终小传的字数区间改为生成提示，不再因成文偏短或偏长判为失败或追加AI调用                                   | ADR-0014、`docs/architecture/INTERFACES.md`          |
| 2026-08-17 | 已接受 | NPC可在台词中使用符合能力边界的专业通识和条件性推断，但不因此获得结构化事实或状态写入权限                        | ADR-0006、`docs/architecture/INTERFACES.md`          |
| 2026-08-17 | 已接受 | 世界生成继承仲裁的hold/may/continue；剧本项以清楚现场功能和尽量新增可感知信息为软目标                            | ADR-0018、`docs/architecture/INTERFACES.md`          |
| 2026-08-17 | 已接受 | 六幕改为玩家所有的判断—行动—回响现场；四项指标采用洞察、身手、协同、信义，常驻暂停左侧且不计算总分               | ADR-0019、`docs/design/CHAPTER_GOALS_AND_OUTCOME.md` |
