# 《隆中对》互动叙事游戏

当前仓库已经完成六幕连续 Web 版的工程接线：玩家通过自由输入介入现场，真实 AI 只提交结构化提案，本地规则负责历史吸引子、人物连续性、指标、结算与 Save v8。正式玩家入口采用 V3“风格化手绘战记册”UI，并已接入六幕主线插图和 21 项运行时音效。

当前目标是继续提高开发效率、规则可靠性和玩家体验。Web 协作试玩按受限访问的在线版本准备；公开发行、Electron、Steam 与社区服务仍按后续里程碑单独立项。

组织协作者 **@xigua925** 可以直接打开[受限在线试玩](https://longzhong-playable.longzhong-playable-zxy34.workers.dev)，使用已有 GitHub 账号通过门禁；无需加入 OpenAI、Cloudflare 或 Enterprise Cloud。需要参与开发时再从[`docs/development/XIGUA925_START_HERE.md`](docs/development/XIGUA925_START_HERE.md)开始。

## 仓库地图

- `apps/game-web/`：六幕玩家 Web 入口，只读取运行时投影并派发动作。
- `apps/ai-gateway/`：本机/服务端 AI 安全边界，负责现场仲裁、人物世界提案、行动证据评估和叙事总结。
- `packages/contracts/`：公共接口、Save v8 与外部输入运行时校验。
- `packages/chapter-content/`：六幕结构化内容、人物连续性和媒体登记。
- `packages/game-domain/`：指标、事实、人物状态、吸引子、证据与结算的唯一规则真值。
- `packages/game-runtime/`：存档事务、六幕适配器调度、AI 请求编排与玩家安全投影。
- `packages/config/`：开发、测试、预览和正式环境的统一配置入口。
- `tests/`：离线、确定的契约、领域、网关、运行时和工具测试。
- `docs/`：产品真值、架构、设计、开发流程、测试策略和资产登记。
- `materials/`：用户提供的策划、参考和外部美术原始交付件。

## 常用命令

```powershell
npm install
npm run task:status
npm run dev:campaign-live
```

`dev:campaign-live`同时启动真实 AI 网关与玩家网页，是六幕现场开发入口；只做无需 AI 的界面工作时使用`npm run dev:game-web`。

## 团队接入与试玩

在线试玩不是公开站点。Cloudflare Access 只放行已确认的`Longzhongai`组织成员，匿名访问、其他 GitHub 用户和直接 AI 请求都会在游戏加载前被拒绝。仓库协作者若只是外部协作者而非组织成员，需要负责人先处理组织成员资格，不能用公开链接绕过。

仓库使用 Git LFS 管理图片、音频和二进制策划资料。首次克隆后先确认本机已安装 Git LFS，再安装锁定依赖：

```powershell
git lfs install
npm install
```

真实 AI 密钥不进入 Git 或 GitHub。负责人通过团队认可的安全渠道单独提供本机配置文件；开发者将其导入 Git 忽略的`.local/ai-provider.json`后再启动试玩：

```powershell
npm run ai:config:import -- --from C:\path\to\ai-provider.json
npm run dev:campaign-live
```

监督者只需查看代码和文档时不需要配置密钥。需要实际运行但不参与开发时，也应使用单独下发、可撤销且额度受限的试玩凭据，不共享负责人主密钥。

验证按改动风险选择最小充分范围。局部开发优先运行直接相关的测试、类型检查或构建；只有公共契约、存档、跨包规则、安全边界、发布流程、里程碑收口，或定向验证不足时运行完整门禁：

```powershell
npm run verify
```

`npm run clean:report`只预览可清理生成物，不删除文件。多窗口并行时，由任务协调器维护写入范围、worktree 隔离与交接，规则见[`docs/development/PARALLEL_TASKS_AND_WORKTREES.md`](docs/development/PARALLEL_TASKS_AND_WORKTREES.md)。

## 当前明确不做

- Electron、Steamworks、云存档、成就与正式安装包；
- 玩家社区后端与公开内容治理；
- 当前六幕 Web 包中的小游戏入口、宿主占位或假结果；
- 用 Mock、固定对白、默认动作或预写剧情代替真实 AI 推演；
- 由项目 AI 制作外部美术成品。

产品冲突以[`docs/product/SOURCE_OF_TRUTH.md`](docs/product/SOURCE_OF_TRUTH.md)为准；协作职责与确认边界见[`docs/collaboration/HUMAN_AI_WORKING_AGREEMENT.md`](docs/collaboration/HUMAN_AI_WORKING_AGREEMENT.md)。
