# 2026-08-31 听感覆盖程序生成音效

- 生成工具：`tools/audio/generate-perceptual-coverage-sfx.mjs`
- 规格：48 kHz、PCM16、stereo
- 外部输入：无；不调用网络、模型、第三方采样或音频库
- 可复现性：固定算法、种子和参数；重复运行产生相同字节
- 混音边界：全部为有限时长非循环声音；场景声由运行时淡入，遇到新场景或主事件时淡出
- 状态：项目自制开发版；最终音色、相对响度和设备疲劳仍由项目负责人试听验收

| 文件                           |    时长 | SHA-256                                                            | 唯一用途               |
| ------------------------------ | ------: | ------------------------------------------------------------------ | ---------------------- |
| `ui-paper-tab.wav`             |  0.32 s | `44a23172bf64d27b9e8f7aad2c1d58d4062dc986a0456d04024822e4e56de083` | 志册分类与条目纸签切换 |
| `ui-modal-open.wav`            |  0.46 s | `cd337b3bdb0145739e4d2b8332267ca7851fe677e6a7f54c6a7d26c4ce361432` | 删除等确认纸条展开     |
| `ui-cancel-soft.wav`           |  0.36 s | `66a1df8f2f007d395183a3e9780885681bbeb0a7d93ca5b1dbf0857ae3d65609` | 取消确认与轻收回       |
| `ui-action-start.wav`          |  0.44 s | `0d39733eaa5c9b75b13bfc2000f145b657df25bdec20232fbd570502c5ea25d1` | 异步操作已经受理       |
| `ui-record-select.wav`         |  0.58 s | `e0326d9467debdab793f1cc6596b68b0f8a13d56b7fd26d0507a0cfad7d7677b` | 选择一卷存档开始续写   |
| `transition-act1-to-act2.wav`  |  5.00 s | `8a2096c47d23f3cca856c3e23c5164e947cb5a0cf4c4541bc1ea8b9969df9e00` | 第一幕至第二幕同步声景 |
| `transition-act2-to-act3.wav`  |  5.00 s | `2b0d4543fa89664f90db289aa820f78df56ea3f1f24fb938544649a2b7147402` | 第二幕至第三幕同步声景 |
| `transition-act3-to-act4.wav`  |  5.00 s | `9ba8ac02de18ae878cff41b6eea2029d6b636fced63fe25a0c19a20c7c16f7a5` | 第三幕至第四幕同步声景 |
| `transition-act4-to-act5.wav`  |  5.00 s | `2a5719cca861449d8a4dca5a3824f501437bbe8ec92d8294646df977cfe153b5` | 第四幕至第五幕同步声景 |
| `transition-act5-to-act6.wav`  |  5.00 s | `ed3b1a5afa7cf962e5a2cf3a3e979be88c9066d747c06ba9799dd7211da533e0` | 第五幕至第六幕同步声景 |
| `ambience-xinye-camp.wav`      | 16.00 s | `5288749db6c1eae4838e3fa32c627a97777afb3d93abcfb3179adcbaad6c55cf` | 第二幕新野营中有限氛围 |
| `ambience-departure-road.wav`  | 15.00 s | `aa117128a0dc00bf3c50aa53765df8dfd82074202dd136a5827cd18977a3f525` | 驿道与归途有限氛围     |
| `ambience-xinye-residence.wav` | 16.00 s | `4ab015fbf40f5fc7fb2437741b064478d736d1f0f432194424eeda70bf863806` | 第三幕新野宅中有限氛围 |
| `ambience-cottage-road.wav`    | 18.00 s | `7eef42f53921d09868af04ebf4b92ffd06a7740341b5d0ff495802573a9acf5c` | 第四幕草庐山路有限氛围 |
| `ambience-command-tent.wav`    | 17.00 s | `5128bb304ca707c5ecba5d407127a2cf92075173db18aa6f7022f41cec366b3a` | 第五幕军帐有限氛围     |
