# 《隆中对》互动叙事游戏

当前仓库处于“工程基线”阶段：先固定约束、接口、测试与完成标准，再开发章节运行时和玩家界面。

## 仓库地图

- `apps/game-web/`：玩家游戏入口；未来由浏览器试玩版和桌面壳共同承载。
- `apps/dev-studio/`：路线、状态、内容和AI异常调试工具，不进入正式玩家包。
- `apps/ai-gateway/`：AI与社区服务的安全边界；当前仅建立职责，不含密钥。
- `packages/contracts/`：跨模块公共契约及运行时校验。
- `packages/config/`：四套环境的唯一配置入口。
- `docs/`：产品权威顺序、架构决策、合作规范、测试策略和完成标准。
- `docs/development/`：Git、分级开发流程与工具脚手架路线。
- `docs/maintenance/`、`docs/learning/`：清理机制与可迭代经验库。
- `tests/`：契约、架构、单元、集成、端到端、视觉和性能测试。
- `materials/`：用户提供的策划文档、UI版式、美术参考、人物资料和动画源素材。

## 当前阶段命令

```powershell
npm install
npm run verify
```

`npm run verify` 是最低质量门禁，依次检查格式、lint、类型、测试和架构边界。

开发中可先运行`npm run verify:fast`获取快速反馈；`npm run clean:report`只预览可清理生成物，不会删除文件。

多窗口并行时，用户只需描述目标；AI通过`npm run task:status`和任务协调器维护写入范围、worktree隔离与阶段交接。具体规则见[`docs/development/PARALLEL_TASKS_AND_WORKTREES.md`](docs/development/PARALLEL_TASKS_AND_WORKTREES.md)。

## 当前不包含

- 正式游戏UI；
- Electron或Steamworks集成；
- 真实AI调用；
- 玩家社区后端；
- 六幕可玩内容。

这些功能只有在公共接口和对应验收测试先建立后才进入实现。

## 人与AI合作

职责、确认边界、任务流程和验收方式见
[`docs/collaboration/HUMAN_AI_WORKING_AGREEMENT.md`](docs/collaboration/HUMAN_AI_WORKING_AGREEMENT.md)。
