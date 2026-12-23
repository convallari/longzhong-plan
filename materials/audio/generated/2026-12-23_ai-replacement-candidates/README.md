# 2026-12-23 AI 历史风格音频替换批次

状态：**已接入本地运行时，等待项目负责人最终试听验收**。负责人已确认首批样片的“克制历史质感”方向可用；本批次替换旧程序化 BGM 与音效，但不改变稳定音频 ID、cue 路由、音量设置持久化和小游戏独立音频策略。

## 生成与处理

- BGM：`text_to_music` 生成 M4A 长曲，运行时保留循环播放配置，由浏览器负责淡入淡出与切幕交叉淡化。
- 音效与环境声：`text_to_audio_plus` 生成 WAV 母版。
- 母版 SHA-256：见 [`source-sha256.json`](./source-sha256.json)，由 `tools/audio/build-ai-replacement-20261223.mjs` 重新生成。
- 运行时映射与每项增益：`tools/audio/runtime-audio-manifest.json`。
- WAV 处理：峰值上限约 `0.89`，按使用场景做有效响度校准，并加入短淡入淡出以避免边界爆音；环境声使用约 280ms 淡变，转场约 90ms，普通短音约 8ms。
- 多个语义接近的 cue 复用同一母版，以控制素材数量；这是当前版本的有意取舍，最终是否需要逐 cue 差异化由试听决定。
- 旧批次原件保留在 `materials/audio/` 下，不删除；运行时目录由替换脚本重建。

## BGM 母版

| 运行时文件                | 母版                          | 来源 URL                               |
| ------------------------- | ----------------------------- | -------------------------------------- |
| `music-cover-scroll.m4a`  | `bgm-cover-history-theme.m4a` | https://aka.doubaocdn.com/s/WlmNV8dWTD |
| `music-act1-watchful.m4a` | `bgm-act1-wartime-watch.m4a`  | https://aka.doubaocdn.com/s/MXqKKeJiWL |
| `music-act2-farewell.m4a` | `bgm-act2-farewell.m4a`       | https://aka.doubaocdn.com/s/9aeQnh07XS |
| `music-act3-seeking.m4a`  | `bgm-act3-seeking.m4a`        | https://aka.doubaocdn.com/s/CEsayG9OdN |
| `music-act4-cottage.m4a`  | `bgm-act4-cottage.m4a`        | https://aka.doubaocdn.com/s/VsXfJgpDZC |
| `music-act5-command.m4a`  | `bgm-act5-command.m4a`        | https://aka.doubaocdn.com/s/EgU6Fw5O1U |
| `music-act6-bowang.m4a`   | `bgm-act6-bowang.m4a`         | https://aka.doubaocdn.com/s/E6ANq3Z7jL |
| `music-epilogue-ink.m4a`  | `bgm-epilogue-ink.m4a`        | https://aka.doubaocdn.com/s/khlIrVOG0a |

生成方向：古琴、洞箫、低沉弦乐与极少量打击声；强调留白、历史质感和场景情绪差异，避免现代电子节拍、人声和无间断强刺激。

## 音效与环境母版

| 母版                      | 来源 URL                               | 主要用途                                                      |
| ------------------------- | -------------------------------------- | ------------------------------------------------------------- |
| `sfx-book-page-light.wav` | https://aka.doubaocdn.com/s/kUYRbWowqR | 轻翻页、书页摩擦                                              |
| `sfx-command-confirm.wav` | https://aka.doubaocdn.com/s/Khgf4xMORa | 命令确认、木案反馈                                            |
| `sfx-ui-wood-tap.wav`     | https://aka.doubaocdn.com/s/UrDA2ZI078 | 2026-12-23 二次修正：普通按钮、标签、选择、恢复的短木叩       |
| `sfx-ui-wood-dismiss.wav` | https://aka.doubaocdn.com/s/O0zSDXsDXT | 2026-12-23 二次修正：取消、关闭、删除的低闷木触点             |
| `sfx-ui-tap-soft.wav`     | https://aka.doubaocdn.com/s/GFXMVOCZ0h | 初版轻触母版，仍偏纸感；保留原件，当前按钮 cue 不再映射       |
| `sfx-ui-cancel-paper.wav` | https://aka.doubaocdn.com/s/GM42eHiLAJ | 初版取消纸声，易被感知为翻页；保留原件，当前按钮 cue 不再映射 |
| `sfx-ui-status-wood.wav`  | https://aka.doubaocdn.com/s/SRPECAfJaF | 状态变化、暂停、动作开始                                      |
| `sfx-ui-error-muted.wav`  | https://aka.doubaocdn.com/s/TQIr6LSKUS | 低闷错误提示                                                  |
| `sfx-success-warm.wav`    | https://aka.doubaocdn.com/s/3xkNOTxxh2 | 成功、解锁、有利判定                                          |
| `sfx-cost-muted.wav`      | https://aka.doubaocdn.com/s/Z6rQvhDjhD | 代价、不利判定、消耗                                          |
| `sfx-book-open.wav`       | https://aka.doubaocdn.com/s/VLNVV3VVLm | 开书、载入、弹窗                                              |
| `sfx-brush-write.wav`     | https://aka.doubaocdn.com/s/fvQ32FSKtt | 毛笔书写                                                      |
| `sfx-seal-stamp.wav`      | https://aka.doubaocdn.com/s/FWbAVKMFsO | 盖章、记录落定                                                |
| `sfx-transition-wind.wav` | https://aka.doubaocdn.com/s/I3NQHd5pMI | 风声、普通转场、幕间留白                                      |
| `sfx-tension-drone.wav`   | https://aka.doubaocdn.com/s/MV8IxRmDSE | 紧张选择、重要转场                                            |
| `ambience-courtyard.wav`  | https://aka.doubaocdn.com/s/G40GUD5CL6 | 草庐、庭院、居所                                              |
| `ambience-road.wav`       | https://aka.doubaocdn.com/s/6UimTmSrFd | 行路、离开、道路转场                                          |
| `ambience-camp.wav`       | https://aka.doubaocdn.com/s/clMG3WKW8f | 军营、夜色、指挥帐                                            |
| `foley-footsteps.wav`     | https://aka.doubaocdn.com/s/T3Yuy3T3Go | 脚步                                                          |
| `foley-hooves.wav`        | https://aka.doubaocdn.com/s/v36igOCCrx | 马蹄                                                          |
| `foley-arrow.wav`         | https://aka.doubaocdn.com/s/4cjriXgTVr | 远程攻击、箭矢                                                |
| `foley-melee.wav`         | https://aka.doubaocdn.com/s/KUjUw4dMqU | 近战命中、突刺                                                |
| `foley-fire.wav`          | https://aka.doubaocdn.com/s/UhkiXdNj9e | 火势、火攻                                                    |
| `foley-horn.wav`          | https://aka.doubaocdn.com/s/IhbfGtZKPq | 信号、进军、战斗进度                                          |
| `foley-map.wav`           | https://aka.doubaocdn.com/s/h4Zr2xJE0t | 地图、情报、纸卷                                              |
| `foley-rustle.wav`        | https://aka.doubaocdn.com/s/vB8oXdkkyh | 起身、衣物摩擦、醒来                                          |

完整的 58 个运行时音效到上述 24 个母版的复用关系，以构建脚本中的 `SFX_MASTERS` 和运行时 manifest 为准。

## 参考工程候选

参考工程内的目录为 `web/assets/audio/bgm/longzhong-shoujieting-v1/`。

- `The Longzhong Counsel - 隆中对.mp3`，约 2:11。
- `Echoes of Xinye - 新野余响.mp3`，约 3:07。

参考工程曾把两首曲重复映射到多个 BGM ID；本批次未采用该重复方案，而是按封面、六幕和尾声分别生成。

## 复现

```powershell
node tools/audio/build-ai-replacement-20261223.mjs
npx vitest run tests/unit/audio-catalog.test.ts tests/unit/audio-port.test.ts tests/unit/campaign-audio-transition.test.ts tests/runtime/game-web-world-session-audio.test.ts tests/runtime/game-web-audio-ui.test.ts tests/runtime/game-web-minigame-host.test.ts
```

## 仍需人工验收

1. 八首 BGM 在真实切幕、暂停、恢复和循环边界的听感。
2. 默认 `25%` 音乐音量与 `70%` 音效音量的平衡；已持久化 `musicVolume: 0` 或静音的浏览器不会自动迁移。
3. 多个 cue 共用母版是否造成明显重复，尤其是军营环境、成功反馈和号角类。
4. 环境声长度、重叠和停止时机是否符合场景。
5. 若负责人否定某一首或某一类，应按稳定 cue/母版 ID 定点替换，不回退全部音频管线。
