# 2026-08-17 音效交付原件

- 原始位置：`C:\Users\zhangxiaoyu\Desktop\0817音效2`
- 接收归档：2026-08-28
- 原件：23个WAV与制作方对照表；`.DS_Store`未归档
- 状态：原件保存；其中5项已作为六幕叙事战场音生成同内容运行时副本

## 程序性初检

- 23/23均为RIFF/WAVE、48 kHz、16-bit、stereo、1.000秒；
- 23项SHA-256均唯一，与原始位置逐项一致；
- 23/23包含C2PA数据；程序可识别Adobe Firefly生成来源，但这不替代商用授权凭据；
- RMS约为-28.64—-9.95 dBFS，同批差异约18.7 dB；
- 9项至少一个采样触及数字满幅，须人工波形与真峰复核；
- 5项最后50毫秒RMS仍高于-30 dBFS，存在尾音硬切风险。

触及数字满幅的原件：

- `battle-attack-shockwave-01—03.wav`
- `battle-attack-slash-01.wav`、`battle-attack-slash-03.wav`
- `battle-attack-thrust-01.wav`
- `battle-impact-heavy-01.wav`
- `ui-tactical-open-01.wav`、`ui-tactical-open-02.wav`

高尾能量原件：

- `battle-event-progress-02.wav`
- `battle-step-foot-02.wav`、`battle-step-foot-03.wav`
- `battle-step-hoof-02.wav`、`battle-step-hoof-03.wav`

## 对照表偏差

交付对照表列出但目录缺失：步兵脚步04、定力破除、单位战败、玩家/敌方回合开始、重大战斗事件、无效操作、目标锁定、状态切换和重要警告。目录则为斩击、突刺、冲击波、普通命中、普通战斗事件和战术界面提供了额外编号变体。运行时以实际文件和稳定ID为准，不依据对照表推断不存在的资产。

## 当前叙事精选

当前Web只复制以下5项，且全部`loop: false`：

- `battle-step-hoof-01.wav`
- `battle-attack-ranged-01.wav`
- `battle-attack-thrust-02.wav`
- `battle-impact-standard-02.wav`
- `battle-event-progress-01.wav`

它们只绑定已提交的历史吸引子，不按AI或玩家文字匹配。其余原件继续作为候选或未来小游戏素材，不进入当前玩家包。发行前仍须完成商用授权和人工听感验收。
