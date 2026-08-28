# 第六幕战前环境图 AI 衍生处理记录（2026-08-28）

- 资产 ID：`art.act6.bowang.environment`
- 运行时文件：`apps/game-web/public/assets/art/lz_act06_bowang_environment_v001.png`
- 项目原件：`materials/art/deliveries/2026-08-28_chapter-illustrations/lz_act06_bowang_environment_v001.png`
- 当前状态：开发运行时已接入；待项目负责人内容、风格与权利复核，不自动视为发行终稿
- 授权依据：项目负责人在当前任务中明确要求补齐章节缺失图片并保持风格一致；本记录只覆盖该缺图，不改变其余美术继续由外部同事交付的默认边界

## 使用位置与内容边界

- 使用位置：第六幕`act6.bowang`引入页，火攻与公开首胜发生之前；稳定页面 ID 为`media-page.act6.bowang-march`。
- 玩家时刻：军令已经下达，玩家正要确认局部职责，但战果与个人代价均未形成。
- 叙事目的：先建立林道、坡势、芦苇、伏击与退路关系，让玩家理解这是一个等待各环节兑现的战场，而不是提前展示胜利。
- 禁止项：火势、战斗烟尘、尸体、胜利阵形、名将近景、玩家外貌、文字、水印、现代物件与奇幻甲胄。
- 版式：3840×1152、10:3、不透明 PNG；中心 5% 只保留连续环境，关键人物与唯一叙事信息避开书脊；四边 4% 不放唯一关键内容。
- 降级：资源加载失败时继续使用运行时现有的可识别缺图状态；图片不承载唯一规则、按钮或结果。

## 生成与处理

- 生成工具：Codex 内置`image_gen`；模型与内部版本未由工具暴露。
- 生成模式：全新生成，未编辑或覆盖现有七张正式插图。
- 内置生成原件：1983×793、24-bit RGB PNG，SHA-256 `A5FDBFDFF1559CE960D1BAD4A8B99451F79FB02295026A7C1F53F3F16E6EDFB8`。
- 画幅处理：从原件裁取`x=0, y=65, w=1983, h=595`，使用高质量双三次插值缩放到3840×1152；不增加、删除或重绘画面内容。
- 项目原件与运行时副本 SHA-256：`2046C0EBF5A656325B4221E7B980542D9FB4544F1EC05D2BDD109B4E8BF1D814`。
- 原始生成文件保留在本机 Codex 生成目录，项目内保存的是完成版式处理后的可追踪副本。

## 最终生成提示

```text
Use case: historical-scene
Asset type: sixth-act chapter intro illustration for a Chinese historical narrative game, extra-wide panoramic book spread
Primary request: create the missing pre-battle environment establishing image for Bowang Slope in the late Eastern Han period, immediately before the ambush begins
Scene/backdrop: a narrowing dirt road winds between low wooded slopes; tall autumn reeds and dry grass bend in the evening wind; sparse late-autumn trees, shallow gullies, hidden side paths, retreat space, and concealed ambush terrain are legible; only a few small distant soldiers or signal posts may be tucked into cover, with no single person as protagonist
Style/medium: polished hand-painted Chinese historical narrative illustration; controlled ink-like linework over painterly gouache textures; detailed environment, restrained realism, tactile paper-friendly color, consistent with a premium illustrated Three Kingdoms campaign book rather than photorealism or glossy concept art
Composition/framing: exact 10:3 ultra-wide panorama; environment is the protagonist; a subtle S-curve road carries the eye across both halves; reserve the central 5% vertical band for the book spine with only continuous terrain there, no faces, gestures, banners, signal objects, or unique story-critical detail; keep all essential terrain and figures at least 4% from the outer edges; preserve useful detail in both left and right thirds
Lighting/mood: late dusk before nightfall, warm muted amber rim light against cool blue-gray shadows; tense, expectant, quiet, no battle climax
Color palette: ochre earth, dry reed gold, subdued olive, smoky blue-gray dusk, restrained coral accents only on tiny cloth ties if needed
Materials/textures: brush-shaped foliage, dry reeds, dusty road, weathered timber signal posts, layered mountain haze
Constraints: historically plausible late Eastern Han clothing, weapons, roads, and field equipment; no text, no calligraphy, no UI, no border, no watermark; do not copy or composite any existing project image
Avoid: absolutely no visible fire, flames, burning reeds, battle smoke, active combat, corpses, blood, victory formation, cheering, close-up famous generals, identifiable player character, central hero, modern objects, fantasy armor, photorealism, 3D render, anime, chibi, oversaturated red-orange sky
```

## 验收记录

- 内容自检：战前状态成立；无火、无战果、无玩家形象、无文字与水印；林道、芦苇、坡势和隐蔽空间可读。
- 技术自检：项目原件与运行时副本哈希一致；PNG 头记录为3840×1152；中心书脊区没有人物面部、手势或唯一关键信息。
- 浏览器验收：生产构建通过；本地生产预览在1920×1080与872×1123窗口均成功解码为3840×1152，画面无拉伸，中央道路与连续地形在两种窗口均保留。截图位于不提交的`output/playwright/bowang-environment-*.png`。
- 未完成验收：本次未为了看图运行真实 AI 六幕全流程，因此尚未在第六幕实际书册页复核纸签遮挡与长期试玩观感；现有媒体布局契约继续保证`wide-10-3`按原比例显示。最终风格、发行权利与实机书页观感仍由项目负责人确认。
