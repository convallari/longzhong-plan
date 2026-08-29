# 第一幕八门阵势图 AI 衍生处理记录（2026-08-29）

- 资产 ID：`art.act1.bamen-formation`
- 运行时文件：`apps/game-web/public/assets/art/lz_act01_bamen_formation_v001.png`
- 项目原件：`materials/art/deliveries/2026-08-28_chapter-illustrations/lz_act01_bamen_formation_v001.png`
- 当前状态：开发运行时已接入；待项目负责人内容、风格与权利复核，不自动视为发行终稿
- 决策沿革：本图于2026-08-28首次制作，当时因把负责人所指缺图误定位为第一幕而被完整撤回；负责人在2026-08-29明确追加要求“把前面做的第一幕阵法图也放进去”，因此本次以新的明确范围重新接入，同时保留第五幕博望部署阵图

## 使用位置与内容边界

- 使用位置：第一幕`scene.act1.verify-formation`首次进入时；稳定页面 ID 为`media-page.act1.bamen-formation`。
- 玩家时刻：曹军阵势已经展开，玩家正要核验观察；徐庶尚未确认阵门，赵云尚未冲阵。
- 叙事目的：让玩家先看到阵形闭合、轻兵与小旗调动、中央主阵与车辙相对稳定的现场，再进行判断；赵云破阵结果仍使用原有正式插图。
- 禁止项：正确阵门、入口/出口标注、箭头、发光路线、颜色答案、文字标签、已破阵状态、主动交战、伤亡与玩家外貌。
- 版式：3840×1152、10:3、不透明 PNG；中央书脊区只保留道路与纵深，不放唯一答案或交互信息。
- 降级：资源加载失败时继续使用运行时现有的可识别缺图状态；图片不承载唯一规则、按钮、正确答案或结算。

## 生成与处理

- 生成工具：Codex 内置`image_gen`；模型与内部版本未由工具暴露。
- 生成日期与模式：2026-08-28，精确对象编辑。以既有赵云破阵图的1920×640只读预览作为地点、镜头与画风参考，移除冲阵骑兵并将曹军恢复为完整阵势；未覆盖既有交付件。
- 参考运行时图：`lz_act01_zhaoyun_break_formation_v001.png`，SHA-256 `53CA18D6F29717BEF7FD35A7207DFEE3B78502FC0FD5CC4F20151B52668DDB4F`。
- 送入生成工具的参考预览：1920×640，SHA-256 `8622B3A6087658E53CF77E585A5517B0ABDDF18102E3118987835E29FBFD5FF7`；该临时预览不进入项目。
- 内置生成原件：2172×724、24-bit RGB PNG，SHA-256 `7275D8CD6620CD3AE166154FAE48355866CC69DD94B346225536AC5F47FDC2C2`。
- 画幅处理：从生成原件裁取`x=1, y=36, w=2170, h=651`，使用高质量双三次插值缩放到3840×1152；不增加、删除或重绘画面内容。
- 项目原件与运行时副本 SHA-256：`1FD76DF739A06E54E7354BBC583F8019F7A7725BB969A3E99DCF325AC23972FC`。
- 原始生成文件保留在本机 Codex 生成目录；本次从可追踪历史提交恢复同哈希项目副本，没有重新生成或重新取样。

## 最终生成提示

```text
Use case: precise-object-edit
Asset type: first-act pre-battle formation illustration for a Chinese historical narrative game
Input images: Image 1 is the edit target and incumbent style/location authority
Primary request: transform only the battle state from Zhao Yun actively breaking the formation into the quiet moment immediately before the formation is recognized
Change: remove every attacking mounted rider and charging figure from the foreground and center approach; remove active weapon swings, attack motion, and breakthrough dust; reconstruct the front ranks so the Cao army formation is intact, closed, disciplined, and visibly arranged as eight interlocking gate-like sectors around the command platform
Preserve exactly: the high panoramic viewpoint, distant city wall and gate, bright spring daylight, blue sky and clouds, terrain, horizon, painterly historical illustration style, ink-like outlines, warm earth palette, troop scale, camera position, and overall composition
Composition/framing: retain the ultra-wide panorama; make all eight formation sectors legible through troop geometry and open lanes without labels; keep the central book-spine band free of faces, gestures, banners, or a single unique clue; do not highlight any entrance or exit as correct
Narrative state: the player can observe that light troops and small flags have shifted while the central banner, heavy cart tracks, and main gates remain stable, but the picture must not announce a conclusion or solution
Constraints: historically plausible late Eastern Han armor, banners, weapons, earthworks, and city architecture; environment and formation are the protagonists; no identifiable player character
Avoid: no Chinese characters, labels, gate names, arrows, diagrams, UI, glowing routes, highlighted correct path, color-coded answer, Zhao Yun, Liu Bei, Xu Shu close-up, active combat, casualties, blood, broken ranks, victory pose, fantasy armor, anime, photorealism, 3D rendering, watermark
Invariants: change only the battlefield state and the removed riders; keep the visual identity and location unmistakably continuous with Image 1
```

## 验收记录

- 内容自检：八面营垒、中央主阵、开阔通道与远处城墙可读；无冲阵人物、交战、文字、箭头、发光路线或被强调的唯一入口。
- 风格自检：镜头、城墙、天空、季节、地貌、墨线和暖土色与既有赵云破阵图保持连续，战前与战后可以被识别为同一地点。
- 技术自检：项目原件与运行时副本哈希一致；PNG头记录为3840×1152；中央书脊区为道路和纵深，没有唯一答案或关键人物。
- 浏览器证据：相同成品哈希曾在2026-08-28的1920×1080与872×1123本地生产预览中成功解码，无拉伸；本次重新接入以定向契约与生产构建复核打包副本，不机械重复相同视口截图。
- 未完成验收：本次未为了看图运行真实 AI 第一幕流程，因此尚未在实际书册页复核纸签遮挡与长期试玩观感；最终风格、发行权利与实机书页观感仍由项目负责人确认。
