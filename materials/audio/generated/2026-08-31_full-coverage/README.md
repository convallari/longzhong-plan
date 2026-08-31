# 2026-08-31 全覆盖程序生成音效

- 生成工具：`tools/audio/generate-full-coverage-sfx.mjs`
- 生成日期：2026-08-31
- 规格：48 kHz、PCM16、stereo
- 外部输入：无；不调用网络、模型、第三方音频或采样库
- 可复现性：固定算法、固定种子和固定参数；重复运行会覆盖为相同字节
- 状态：项目自制开发版运行时；最终音色与混音仍待项目负责人试听

生成器以振荡器、确定性带限噪声、包络、声像和短延迟合成 16 项缺口。源 WAV 与玩家运行时均通过清单构建，当前不再做额外增益处理。

| 文件                             |   时长 | SHA-256                                                            | 主要用途                 |
| -------------------------------- | -----: | ------------------------------------------------------------------ | ------------------------ |
| `ui-error-soft.wav`              | 0.48 s | `f9c0d73bb3c35b11b00bbc1287e8e283be27a1e74024be482507e831b5bab882` | 错误、非法记录操作       |
| `ui-recovered.wav`               | 0.76 s | `b5e13232444e4a76057795802d4fa2da9e029830cd9c677728d166d192086d43` | 重试或冻结恢复           |
| `record-load.wav`                | 0.95 s | `6f1cfc2a38d557e50669a288961219fa91b462f33651a21dcefa92397fa0794b` | 成功续写记录             |
| `ui-pause.wav`                   | 0.62 s | `6d0d00221fe902f95ec8a0be8567624617bfe1a3968e0af407e1a874ab732a5b` | 暂停完成                 |
| `ui-resume.wav`                  | 0.68 s | `4b5488412b27f170166782bd39746244a62b16c79340a8239f9baf9d4279ed6e` | 恢复完成                 |
| `response-complete.wav`          | 0.40 s | `fbb6a0bb8f66b5f8653ac3b4e3e8ebec808ba73ff2a023cbbfa9eebab1dc4961` | 无更高语义音时的回应完成 |
| `growth-advance.wav`             | 0.90 s | `fc8528aae2856a30ec18167c656bf048e12e63b468ab5374c88ca632aa0fda12` | 指标正向证据             |
| `growth-cost.wav`                | 0.90 s | `4aaa702e0ce018909e420ade74855cb13ebd518e3db13ecc9c19caf8c05f275f` | 指标代价证据             |
| `journal-unlock.wav`             | 1.12 s | `7a14a26ffd7eaea9e662d15d78c73954fd807b2b28efdc6439417aef1c195145` | 志册条目解锁             |
| `record-delete.wav`              | 0.78 s | `b813cc46fdba060f284f5bf2424e163fff0573f7d9b41f297b7025738384450e` | 删除非当前记录成功       |
| `narrative-wake-rustle.wav`      | 1.35 s | `c01c40e6f4ba8b5b1519c1853f0acbcb814141b0c55770cd12d58542867e0449` | 孔明自然醒转             |
| `narrative-tactical-map.wav`     | 1.50 s | `e1f969c7e944821d7ab1bcf1c05e34f4a9d23a7d27a35cec3ce953379babb5e3` | 博望部署阵图             |
| `narrative-battle-signal.wav`    | 2.10 s | `bc754d305e32afc12f3d56334bc53e93d2f9dee1c5e3587f812b56af137c38a5` | 博望诱敌信号             |
| `narrative-fire-assault.wav`     | 3.60 s | `3239d4501708df7adda269584fa0f5d1a0d066522273c2f8f957a09861b3e8f0` | 伏击与火攻               |
| `narrative-victory-sequence.wav` | 3.10 s | `93c90a3d57b3db5c2cc1c61f8af362bb87c3a87fe470305357ed009f7b8e44ce` | 博望公开首胜             |
| `ambience-cottage.wav`           | 8.00 s | `56ec8a5ded9d47643166ccbffc218b39ef4b406278ebadaaabc6991d9bcf8d6e` | 草庐外一次性稀疏氛围     |

本目录是可复现源资产，不是手工修改区。修改音色时应更新生成脚本、重跑生成与运行时构建、记录新哈希，并重新进行人工试听。
