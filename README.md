# 《隆中对》Interactive Narrative Game

> A Chinese historical interactive game that turns **The Longzhong Plan** into a playable, AI-assisted reading and strategy experience.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Play%20now-7c3aed?style=flat-square)](https://longzhong-playable.longzhong-playable-zxy34.workers.dev)
[![Node](https://img.shields.io/badge/Node.js-24-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tests](https://img.shields.io/badge/Tests-620%20passed-22c55e?style=flat-square)](https://vitest.dev/)
[![Architecture](https://img.shields.io/badge/ADRs-29-orange?style=flat-square)](docs/architecture/decisions/)

## 项目简介

《隆中对》是一款面向 Web 的历史互动叙事原型。玩家从新野出发，经历徐庶离去、三顾茅庐、诸葛亮出山与博望首胜等关键节点，通过阅读、对话、调查、判断和策略行动，参与一段可恢复、可追踪的三国叙事。

这个项目重点探索三个问题：

- 如何把历史文本转化为玩家能够理解、选择并承担后果的互动现场。
- 如何让 AI 负责自然语言表达，同时把事实、权限、指标、路线和结局交给确定性规则。
- 如何用一套可存档的世界状态，让 NPC 的知识、承诺、关系和行动在多幕剧情中保持连续。

## 在线体验

- **Playable Demo**: [longzhong-playable.longzhong-playable-zxy34.workers.dev](https://longzhong-playable.longzhong-playable-zxy34.workers.dev)
- 首次加载可能需要等待静态资源完成下载。
- 当前演示重点展示 Web 端叙事流程与交互框架，AI 服务能力取决于部署环境配置。

## 架构与设计

整个工程采用 monorepo 分层，严格区分应用层、运行时编排与领域真值，并通过端口接口接入所有外部能力（AI、存储、小游戏、部署平台），保证领域规则可以脱离任何具体供应商离线测试。

```mermaid
flowchart TB
  subgraph apps["apps · 应用层"]
    web["game-web<br/>书册 UI：只读状态 · 派发动作"]
    gateway["ai-gateway<br/>AI 边界：结构化提案 · 失败处理"]
  end
  subgraph packages["packages · 运行时与领域"]
    runtime["game-runtime<br/>存档事务 · 幕间编排 · AI 调度"]
    domain["game-domain · 唯一真值源<br/>指标 · 事实 · 路线 · 结算"]
    content["chapter-content<br/>六幕内容 · 章节适配器"]
    contracts["contracts<br/>公共接口 · Save v8 · 端口契约"]
    config["config<br/>环境配置校验"]
  end
  external["外部端口<br/>AI 供应商 · 存储 · 小游戏 · 部署平台"]
  web -->|玩家动作| runtime
  gateway -->|结构化提案| runtime
  runtime --> domain
  runtime --> content
  runtime --> contracts
  config --> runtime
  domain -. 端口注入 .-> external
```

AI 可以自由组织语言，但永远不能直接修改世界状态。任何 AI 输出都必须先通过本地验证器，才能被规范化为状态效果：

```mermaid
flowchart LR
  proposal["AI 生成<br/>对白 · 行动 · 事件提案"] --> validator{"本地验证器<br/>行动者在场 · 知识 · 能力<br/>允许动作 · 世界修订 · 历史边界"}
  validator -->|通过| commit["规范化为状态效果<br/>提交领域状态与存档"]
  validator -->|拒绝| halt["保留最后有效状态<br/>明确暂停，不伪装成功"]
```

## 核心亮点

### 1. AI 负责表达，领域规则负责真值

AI 可以生成对白、人物行动和原著空白事件提案，但不能直接修改指标、胜负、成就或存档。所有提案都要经过本地验证器，检查行动者在场、知识、能力、允许动作、世界修订与历史边界后，才会成为规范化状态效果。

### 2. 历史节点稳定，过程允许变化

六幕剧情使用 `hard / elastic / free` 三类历史吸引子。徐庶离开、诸葛亮出山和博望公开首胜等硬节点保持稳定，玩家仍可以改变过程、获得的信息、人物判断、承担的职责与局部战果。

### 3. 玩家行为可解释、可恢复

局部失手会进入完整结算，玩家可以看到原因、代价与后续入口。AI 不可用、响应非法或连续修复失败时，系统保留最后有效状态并明确暂停，不用固定对白或隐藏数值伪装成功。

### 4. 叙事 UI 与工程架构分离

渲染层只读取状态并派发动作，游戏规则集中在 `packages/game-domain`，运行时编排位于 `packages/game-runtime`，AI 网关通过端口接入。章节差异进入内容包与适配器，避免把章节逻辑散落在通用 UI 中。

## 工程规模

以下数据来自当前版本的真实仓库统计：

| 维度            | 数据                                                         |
| --------------- | ------------------------------------------------------------ |
| TypeScript 源码 | 211 个文件，约 29,500 行                                     |
| 自动化测试      | 112 个测试文件，620 个测试，全部离线可重复                   |
| 架构决策记录    | 29 份 ADR，覆盖 AI 边界、存档、端口、UI 与发布               |
| 工程形态        | npm workspaces monorepo，2 个应用 + 5 个内聚包               |
| 质量门禁        | Prettier · ESLint · tsc · Vitest · 边界/治理检查 · CI 自动化 |

## 仓库结构

| 目录                        | 作用                                  |
| --------------------------- | ------------------------------------- |
| `apps/game-web/`            | Web 游戏入口、场景呈现与玩家交互      |
| `apps/ai-gateway/`          | AI 请求边界、结构化提案与失败处理     |
| `packages/game-domain/`     | 指标、事实、路线、结算与可存档状态    |
| `packages/game-runtime/`    | 存档、幕间推进、AI 调度与状态投影     |
| `packages/contracts/`       | 公共接口、Save v8 与外部端口契约      |
| `packages/chapter-content/` | 六幕章节内容、资产登记与章节适配      |
| `packages/config/`          | 开发、预览与部署配置的校验入口        |
| `tests/`                    | 单元、契约、运行时与边界测试          |
| `docs/`                     | 产品基线、架构决策、UI 规范与开发流程 |

## 本地运行

环境要求：Node.js 24，npm 11。

```powershell
npm install
npm run dev:game-web
```

打开终端输出的本地地址即可预览 Web 端。需要连接真实 AI 网关时使用：

```powershell
npm run dev:campaign-live
```

AI 配置只从本地配置文件读取，浏览器端不包含模型密钥。请参阅 [docs/development/SHARING_RELEASE.md](docs/development/SHARING_RELEASE.md) 了解分享和部署边界。

## 验证命令

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build:game-web
```

完整门禁：

```powershell
npm run verify
```

## 面试导览

建议先打开在线演示获得整体感受，再回到代码，按以下三条路径阅读，每条路径对应一项可验证的工程能力：

1. **规则隔离能力**：从 `packages/game-domain/` 开始，看指标、事实、吸引子与结算如何作为唯一真值源从渲染层隔离，相同状态与随机种子如何得到确定结果。
2. **AI 安全边界**：再看 `apps/ai-gateway/` 与 `packages/contracts/`，看 AI 输出如何被约束为结构化提案、验证器如何拒绝非法动作，以及超时、断网和非法响应时如何保留状态并暂停。
3. **状态投影与交互**：最后看 `apps/game-web/` 与 `packages/game-runtime/`，看领域状态如何投影成书册 UI、玩家动作如何派发，以及 NPC 的知识、承诺与关系如何跨幕保持连续。

配合 `docs/architecture/decisions/` 中的 ADR，可以看到每个重要设计选择背后的权衡记录，而不只是最终代码。

## 当前状态

项目仍在持续迭代。当前版本已具备可运行 Web 入口、六幕内容骨架、真实 AI 网关接入边界、可存档世界状态、局部战果结算与自动化质量门禁。Electron、Steamworks 和更多小游戏端口仍属于后续工作。

## License

本仓库当前用于个人作品展示与求职交流。第三方素材和依赖请遵循其各自许可证。正式开源许可证待补充。

---

### English summary

**Longzhong Plan** is an AI-assisted interactive historical narrative prototype for the Web. It combines reading, character dialogue, investigation, decision-making and tactical consequences across six story acts. AI generates language and structured proposals, while deterministic local rules own world state, permissions, metrics, endings and saves. The codebase is a TypeScript monorepo with 29 architecture decision records and 620 offline, reproducible tests, demonstrating a clean separation between AI expression, deterministic domain truth and a port-based application architecture.
