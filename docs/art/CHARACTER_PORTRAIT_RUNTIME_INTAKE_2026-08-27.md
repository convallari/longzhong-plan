# 人物志肖像运行时接收记录｜2026-08-27

## 范围与结论

项目负责人于2026-08-27确认将`materials/art/characters/`内已有角色成品用于人物志人物卡。首批只接入当前六幕已具备完整成品且会进入玩家经历的七人：刘备、徐庶、诸葛亮、关羽、张飞、赵云、孙乾。原始PNG全部保留，运行时使用等比例缩小的512×768 JPEG衍生图；没有已登记肖像的人物显示姓名占位，不从外部临时抓图。

本次接收只确认产品用途、文件对应关系与技术处理，不等于Steam发行权利验收。当前目录未发现可独立核验的授权凭据，发行前仍须由项目负责人确认来源、商业使用范围和署名要求。

## 原件与稳定ID

| 人物   | 稳定资产ID                            | 原件                  | 原始像素  | 原件SHA-256                                                        | 运行时文件                                |
| ------ | ------------------------------------- | --------------------- | --------- | ------------------------------------------------------------------ | ----------------------------------------- |
| 刘备   | `portrait.character.liu-bei.v001`     | `武将铭牌+刘备.png`   | 1024×1536 | `D8FF6791A44392E3D55BA5EEFF782475D1B0393AD639C4D58D18FA546AC59BB6` | `portrait_character_liu_bei_v001.jpg`     |
| 徐庶   | `portrait.character.xu-shu.v001`      | `徐庶+铭牌v2.png`     | 1024×1536 | `A0C668E1F4ADC28F18F4230C3028209FBF28838B3BCED719B02FB299FDBFF19B` | `portrait_character_xu_shu_v001.jpg`      |
| 诸葛亮 | `portrait.character.zhuge-liang.v001` | `武将铭牌+诸葛亮.png` | 1023×1537 | `226F93EA3F5E4F6550D300D236025621F81D7F0E7704971CF53E82BFD88C1947` | `portrait_character_zhuge_liang_v001.jpg` |
| 关羽   | `portrait.character.guan-yu.v001`     | `武将铭牌+关羽.png`   | 1023×1537 | `7C25556CB6660D131F36CDB1B1F33C8A87958729F3CE12CF6F72AA8E42AC448B` | `portrait_character_guan_yu_v001.jpg`     |
| 张飞   | `portrait.character.zhang-fei.v001`   | `张飞+铭牌.png`       | 1024×1536 | `D132166F05CD08304E1D59A6FDDFC722D7F0D47E69C5C33418F632542A7C20F1` | `portrait_character_zhang_fei_v001.jpg`   |
| 赵云   | `portrait.character.zhao-yun.v001`    | `武将铭牌+赵云.png`   | 1024×1536 | `168930506172A63724181E007FFD151D312C4AA062F30D53B1B2BABC27C135D2` | `portrait_character_zhao_yun_v001.jpg`    |
| 孙乾   | `portrait.character.sun-qian.v001`    | `武将铭牌+孙乾.png`   | 1024×1536 | `B085E731BD290ECC2C73762CC3B9ED60170F8D7B2A8C86EFA7989E63F30247B8` | `portrait_character_sun_qian_v001.jpg`    |

原件目录：`materials/art/characters/`。运行时目录：`apps/game-web/public/assets/art/characters/`。

## 衍生处理

- 工具：Windows `System.Drawing`；高质量双三次缩放，JPEG质量88。
- 输出：512×768、sRGB兼容JPEG；保持完整2:3卡面，不裁掉铭牌，不覆盖原件。
- 用途：人物志主卡与典故/名物条目的关联人物缩略图；不作为剧情事件插画或对话状态变体。
- 版式：人物卡采用`object-fit: cover`，当前七图均按中央位置显示；未来若单图需调整，只在人物档案登记稳定`objectPosition`，不修改领域规则。

## 运行时文件校验

| 文件                                      |   字节 | SHA-256                                                            |
| ----------------------------------------- | -----: | ------------------------------------------------------------------ |
| `portrait_character_liu_bei_v001.jpg`     | 143913 | `5256A7436A178E23C77D66C6177D888CC9B0E3AE12C57B56170E7391E7CE232A` |
| `portrait_character_xu_shu_v001.jpg`      | 138338 | `07F47F0B940E0E8BDDF63D3D0EDDA1A58E575CC22B73DBD13BF69A401B4DE2C9` |
| `portrait_character_zhuge_liang_v001.jpg` | 144587 | `84C61CE16CF28007BEAFD692EA4E7EAC3FAB7FA3001AE9445BB01950EFDFFA30` |
| `portrait_character_guan_yu_v001.jpg`     | 152709 | `AD043165ADE044500E51A21D42ED5DCAADB4B16DFCC56803383618EEA30A4BE7` |
| `portrait_character_zhang_fei_v001.jpg`   | 157676 | `A8089EBD39EE9D3D68AC05BE4AC9EB72FA77C8B06ABF6C8424302C6A6C0FE8B3` |
| `portrait_character_zhao_yun_v001.jpg`    | 157139 | `9660C786D3EA8DAFCE1A8F4E10B41419D74DB2A557511A32820E695BA1ADA720` |
| `portrait_character_sun_qian_v001.jpg`    | 133378 | `029A5E0AF51BCD684CF4A56471723C88B11C21A111CD38AAE8C253B7AEF31199` |

## 验收边界

- 已完成：稳定ID、源文件映射、尺寸与哈希、运行时衍生、缺图回退、自动测试与页面构建。
- 待人工确认：七张卡面在桌面与窄屏中的阅读密度、文字与铭牌是否重复造成干扰。
- 发布前必需：补齐或确认权利凭据，并复核最终安装包只包含运行时衍生图，不把整个原始素材目录打入玩家构建。
