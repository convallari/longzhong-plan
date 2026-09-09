# xigua925 启动《隆中对》

这份说明给组织协作者 **@xigua925** 使用。只想试玩时不需要拉代码或配置 AI；需要参与开发时，再按后半部分准备本地环境。

## 1. 直接在线试玩

打开：<https://longzhong-playable.longzhong-playable-zxy34.workers.dev>

首次打开时选择 GitHub 登录，并使用`xigua925`账号完成授权。你不需要注册 OpenAI、Cloudflare 或 Enterprise Cloud，也不会看到生产 AI 密钥。之后 24 小时内通常不需要重复登录。

如果页面显示`Access denied`或`Authentication error`，先确认当前浏览器登录的是`xigua925`。仍被拒绝时直接把报错页面交给项目负责人处理，不要注册新平台账号，也不要请求公开链接。这个门禁按`Longzhongai`组织成员资格放行；仓库外部协作者身份本身不等于组织成员。

## 2. 首次拉取（仅开发需要）

准备 Node.js 24、npm 11、Git 和 Git LFS。然后在 PowerShell 中执行：

```powershell
git clone https://github.com/Longzhongai/long-zhong-chapter.git
cd long-zhong-chapter
git lfs install
git lfs pull
npm install
```

如果图片或声音只有一行 LFS 指针文字，先重新运行`git lfs pull`，不要修改这些文件来“修复”。

## 3. 先做两个检查

每次开始修改前，在仓库根目录运行：

```powershell
npm run task:status
git status --short
```

同时先读根目录`AGENTS.md`和`docs/learning/LESSONS.md`。已有未提交文件属于原作者；不要覆盖、暂存或顺手整理与当前任务无关的变化。

## 4. 本地启动方式

只检查页面、排版或不需要人物回应的交互：

```powershell
npm run dev:game-web
```

浏览器打开终端打印的本地地址，通常是`http://127.0.0.1:5173`。这个模式故意不提供 AI，不能用于判断六幕剧情是否可玩。

需要真实人物回应和完整六幕现场时，先通过团队认可的安全渠道取得独立、可撤销、额度受限的本机配置文件，再执行：

```powershell
npm run ai:config:import -- --from C:\path\to\ai-provider.json
npm run dev:campaign-live
```

密钥只应进入 Git 忽略的`.local/ai-provider.json`。不要把配置、密钥、请求原文或`.runtime`日志提交到 Git、截图或聊天。

## 5. 出错时先看这里

- 页面提示人物回应不可用：保持页面不关闭，重新运行`npm run dev:campaign-live`，再使用页面内恢复动作；不要用固定对白或 Mock 冒充恢复成功。
- 默认端口被占用：六幕启动器会选择相邻空闲端口，以终端实际地址为准。
- 安装或构建报 Node 版本错误：切换到 Node.js 24 后重新运行`npm install`。
- 图片、声音缺失：确认 Git LFS 已安装并运行`git lfs pull`。
- 要开始写入任务：遵守`docs/development/GIT_WORKFLOW.md`与`docs/development/PARALLEL_TASKS_AND_WORKTREES.md`，由任务协调器登记范围；不要直接在别人的活动 worktree 中修改。

## 6. 提交前

先运行能直接证明本次改动的最小测试、类型检查或构建。若改动触及公共契约、存档、安全边界、跨包核心规则或发布流程，再运行：

```powershell
npm run verify
```

提交只暂存本任务路径，格式使用`type(scope): 结果`。推送、合并、发布和真实账号权限变更仍由项目负责人确认。
