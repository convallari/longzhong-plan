# 2026-08-31 全程循环背景音乐

- 生成工具：`tools/audio/generate-continuous-music.mjs`
- 规格：48 kHz、PCM16、stereo；每条 24 秒；运行时无缝循环
- 外部输入：无；不调用网络、模型、第三方采样或音频库
- 可复现性：固定算法、种子和参数；重复运行产生相同字节
- 混音边界：音乐独立于效果音；切幕交叉淡化；首次浏览器交互解锁后持续播放
- 状态：项目自制开发版；最终音色、重复疲劳与扬声器听感仍由项目负责人试听验收

| 文件                      |    时长 |      峰值 |   全段 RMS | 首尾接缝差 | SHA-256                                                            | 唯一用途                     |
| ------------------------- | ------: | --------: | ---------: | ---------: | ------------------------------------------------------------------ | ---------------------------- |
| `music-cover-scroll.wav`  | 24.00 s | -5.7 dBFS | -18.0 dBFS |    0.00226 | `43d482dbb48bea8aece0fd8d95bdb2879ba204dfa8bc2e7c78e7e14de19a581d` | 封面、开篇首页、载入与阻塞页 |
| `music-act1-watchful.wav` | 24.00 s | -5.7 dBFS | -18.1 dBFS |    0.00131 | `3ee71729269366acaa54c1311f28b09c36af0f5b89733ea419c47c1e9ce2bd4c` | 第一幕新野初试的戒备与试探   |
| `music-act2-farewell.wav` | 24.00 s | -5.7 dBFS | -18.5 dBFS |    0.00233 | `d883394fdbd9f5e319e5ec3bd87a07e2c4c3b2d4de127fc7ee3142ae7e2fa3c2` | 第二幕徐庶离别的克制与余韵   |
| `music-act3-seeking.wav`  | 24.00 s | -5.7 dBFS | -18.0 dBFS |    0.00178 | `7a396d14401354dae218a61c1b324a6547dc8d0fe1432a57393a471a2953537b` | 第三幕再访隆中的行路与求索   |
| `music-act4-cottage.wav`  | 24.00 s | -5.7 dBFS | -18.1 dBFS |    0.00225 | `068e759d89c951fdb9841b6abd94774651553ff7c430c6163286c17c63a8c849` | 第四幕草庐相会的澄明与展开   |
| `music-act5-command.wav`  | 24.00 s | -5.7 dBFS | -18.0 dBFS |    0.00104 | `7c0aeae936845e45781eeb4188a7fbf2df7298da468df33fb5736cf597fe4b23` | 第五幕受命与整军的沉着推进   |
| `music-act6-bowang.wav`   | 24.00 s | -5.7 dBFS | -17.5 dBFS |    0.00068 | `a09240ef6f312e756ab069e06f6cb0aa89b4710be77f5a1bb85330e3131da709` | 第六幕博望交锋的紧张与决断   |
| `music-epilogue-ink.wav`  | 24.00 s | -5.7 dBFS | -18.1 dBFS |    0.00209 | `df0593ce05915ffe0e49ac7d58e350ce1c57297be54ce0bf4444c1222a9ec8f4` | 六幕列传成文后的回望与收束   |
