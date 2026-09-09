# 街亭小游戏宿主桥接交接单

目标是增加宿主桥接，不改 `C:\Users\zhangxiaoyu\Documents\街亭小游戏` 的玩法、波次、合成规则、内部 HUD 或独立存档。

## 已接入的最小桥接

桥接已实现于 `C:\Users\zhangxiaoyu\Documents\街亭小游戏\src\app\hostBridge.js`，并由正式入口 `src/main.js` 接线。独立打开时桥接保持休眠，原玩法和本地战绩不变。

已发布的正式地址：
`https://convallari.github.io/jieting-mini-game/?motion=full&v=bbcd460`

2026-09-04 已发布私有源码提交 `bbcd460f4193d0aa5fabaa6908a1d12e32f4b1ca` 的纯 Pages 产物。
`verify-pages-live.mjs` 已核对线上 `release.json`、121 个文件及关键资源；静态协议探针和真实浏览器
MessageChannel 握手均通过。

小游戏启动后监听宿主 `postMessage`：

```ts
{
  kind: 'longzhong:minigame:launch',
  protocolVersion: 1,
  request: MiniGameLaunchRequest,
  port: MessagePort,
}
```

收到消息后只做以下事情：

1. 校验 `protocolVersion` 和 `request.minigameId`，保存 `request.runId / request.seed / request.accessibility` 到本局运行上下文；
2. 用 `request.seed` 初始化现有随机源（不改变玩法规则）；
3. 通过 `port.postMessage({ protocolVersion: 1, type: 'ready', runId })` 表示画布已经可操作；
4. 沿用现有游戏完成判定，在原有 `recordCampaignResult` 位置记录标准结果候选：

```ts
{
  contractVersion: 1,
  runId,
  minigameId: 'tactical_lane_defense',
  outcome: 'excellent' | 'success' | 'partial' | 'failed',
  score: 0..100,
  tags: ['signal_clear', 'route_preserved', ...],
  completedAtMs: Date.now(),
  stats: {
    protected_units: number,
    signal_errors: number,
    reserve_called: boolean,
  },
}
```

5. 保留原结算页给玩家查看；玩家点击嵌入模式专用的“返回主线”后，才通过 `port.postMessage({ protocolVersion: 1, type: 'completed', runId, result })` 发送一次完成事件。“再来一局”会清除尚未提交的候选结果；
6. 监听宿主 `{ kind: 'longzhong:minigame:abort', protocolVersion: 1, runId }`，停止计时器/音频/输入并销毁本局，不写入主游戏数据；
7. 将 `request.accessibility.reducedMotion / subtitles / musicVolume / effectsVolume` 映射到现有表现设置；主工程默认传入 `musicVolume: 0`，音效音量沿用系统页设置。

宿主采用全视口舞台，保证小游戏获得至少 `960×640` 的布局空间，并提供独立的“退出局部战局”按钮。点击退出后先给出“继续战斗/放弃战斗”选择；确认放弃按0分失败结果结算，扣除对应战果指标后回到主游戏。加载桥接的等待上限为15秒；收到 `ready` 后切换为45分钟游玩上限，避免原先3分钟总超时截断正常战局。

## 明确禁止

- 不读取或写入主游戏 `WorldState`、Save v8、AI 请求、AI 回复、主窗口 URL 或主游戏 localStorage；
- 不通过父窗口 DOM、全局变量、Canvas 截图、OCR、轮询 best score 来通知完成；
- 不把指标变化、剧情事实、场景跳转、NPC关系或胜负硬节点写进结果；
- 不把 `protectedUnits` 等 camelCase 统计键发送到宿主。统计键必须是稳定的小写 ID（例如 `protected_units`）。

## 交接验收

- 独立运行时现有玩法测试与最高分记录不变；
- iframe 内启动、完成、刷新、关闭各只产生一次对应消息；
- 宿主收到非法消息、错误来源或错误 `runId` 时拒绝并将运行标为技术失败；
- 桥接未部署时主工程入口保持关闭，不用假结果代替。

## 本地联调配置

启动小游戏时使用 `127.0.0.1:5174`，启动主游戏时把 `LONGZHONG_MINIGAME_URL` 设置为该地址。快速验证结算通道时可以仅在联调命令中追加小游戏已有的 `debugEnd=hold` 参数；正式配置不得携带调试参数。

生产构建使用：

```powershell
$env:LONGZHONG_MINIGAME_URL = 'https://convallari.github.io/jieting-mini-game/?motion=full&v=bbcd460'
npm run build:game-web
```

后续小游戏版本更新后，先替换 `v` 为新的发布提交短 SHA，再打开主线入口。
