# 2026-08-28 音效交付原件

- 原始位置：`C:\Users\zhangxiaoyu\Desktop\0828音效`
- 接收归档：2026-08-31
- 提供方：项目同事（姓名与授权凭据未随目录提供）
- 原件：6 个 WAV 与 1 份中英文名称对照表
- 状态：原件逐项原样保存；6 项均进入开发版运行时，发行权利仍待项目负责人关闭

## 程序性初检

6/6 均为 RIFF/WAVE、PCM16、48 kHz、stereo；三个环境/帷幕声为 8 秒，两个抉择过渡声为 2 秒。归档件与桌面原始位置逐项 SHA-256 一致。

| 原件                                   | SHA-256                                                            | 峰值 dBFS | 整段 RMS dBFS | 运行时增益 |
| -------------------------------------- | ------------------------------------------------------------------ | --------: | ------------: | ---------: |
| `battle-ambience-mountain-camp-01.wav` | `910ff2447273ee9d2ef8a77de53bb3e5bdfea924c367d8442be3c1295d0d847b` |    -16.57 |        -38.23 |     +10 dB |
| `battle-ambience-night-camp-01.wav`    | `a8fa59d29c99fa0c2ab49dcef2e7755dc9c88a619e335616131e6b60cc4db279` |    -23.56 |        -38.57 |     +12 dB |
| `battle-ambience-night-camp-02.wav`    | `456a088a75a0d6e0780c343862c2905c09b9e72cbd188831ab3b51579b20fe7e` |    -14.91 |        -34.51 |      +7 dB |
| `battle-event-choice-tension-01.wav`   | `3cdc88b31b1d9ef07325d00b4c0385d58676909ede7a65623b8a1575b797929d` |     -1.56 |        -16.08 |       0 dB |
| `battle-event-choice-tension-02.wav`   | `b53cca6ba72d11254706ed78371c81a2bb3abdf880e08d5605feef58306ed377` |     -0.07 |        -14.39 |      -3 dB |
| `scene-curtain-wind-01.wav`            | `2fad0f25026a447a8b46b051fce3a12517b68ffe43d05606ef07d238cbe21065` |    -17.28 |        -36.68 |     +10 dB |

增益只生成运行时副本，不覆盖这里的交付原件；`tools/audio/runtime-audio-manifest.json`记录逐项来源和参数，`tools/audio/build-runtime-audio.mjs`在任何采样削波时直接失败。

## 权利与听感边界

目录和文件元数据不足以证明商用授权，故不得把“同事提供”自动写成“发行权利已确认”。当前只作为项目开发版素材。环境声为一次性稀疏氛围落点，不循环；两个抉择声与帷幕声只绑定稳定历史吸引子。最终相对响度、设备表现与叙事观感仍需项目负责人实际试听。
