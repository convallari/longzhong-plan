# 第五幕博望部署阵图 AI 衍生处理记录（2026-08-28）

- 资产 ID：`art.act5.bowang-deployment`
- 运行时文件：`apps/game-web/public/assets/art/lz_act05_bowang_deployment_v001.png`
- 项目原件：`materials/art/deliveries/2026-08-28_chapter-illustrations/lz_act05_bowang_deployment_v001.png`
- 当前状态：开发运行时已接入；待项目负责人内容、风格与权利复核，不自动视为发行终稿
- 授权依据：项目负责人明确纠正缺图位置为第五幕并要求补充；此前误接入第一幕的资产、内容与文档已经用独立`git revert`提交完整撤回

## 使用位置与内容边界

- 使用位置：第五幕`attractor.act5.kongming-deploys-bowang`提交后；稳定页面 ID 为`media-page.act5.bowang-deployment`。
- 玩家时刻：孔明已取得调度权，军令已经落到地形与人手；出战、交火和公开胜果均尚未发生。
- 叙事目的：在程序原生职责关系图之后，把主路诱敌队、两翼伏兵、信号位、未点燃引火物和撤路投影为同一幅可观察的战前部署图。
- 禁止项：火势、烟尘、主动交战、伤亡、胜利姿态、玩家外貌、名将近景、文字标签、箭头、发光路线、颜色答案与可点击阵图。
- 版式：3840×1152、10:3、不透明 PNG；中央6%只保留连续道路和地形，不放人物、旗杆、信号或唯一信息。
- 降级：资源加载失败时继续使用运行时现有的可识别缺图状态；程序原生关系图与文字仍承担可访问的职责说明，图片不承载唯一规则或结果。

## 生成与处理

- 生成工具：Codex 内置`image_gen`；模型与内部版本未由工具暴露。
- 生成模式：先以两张既有博望图作地点与画风参考全新生成，再对首版执行一次精确对象编辑，清空书脊中央的兵马与旗杆；未覆盖既有交付件。
- 参考图1：第六幕战前环境图，项目原件 SHA-256 `2046C0EBF5A656325B4221E7B980542D9FB4544F1EC05D2BDD109B4E8BF1D814`；送入生成工具的1600×480预览 SHA-256 `A3886E3639AFA96716FB429AEC8423AC70FDAE7BA1AE36D4D574C8DDFCB7E08F`。
- 参考图2：博望公开首胜图，运行时原件 SHA-256 `C97BE580700EEF9965BA435FD84DBCFA4059815F917C7604199C7C2110B10126`；送入生成工具的1600×533预览 SHA-256 `6632F828ED4AB4AD0EDBECBF594B0DC799FEC15475D48C86C8F4CCBB041BC884`。
- 首次生成原件：2048×768、24-bit RGB PNG，SHA-256 `B73EB649FACB444429B6DB8F121BBC39467AAEDDE9D0D14A2D6ED1E26AAF767E`。
- 书脊修订原件：2048×768、24-bit RGB PNG，SHA-256 `BC3A19077605A12F25E317C764165DEC4C971D68BC41B7455B8618C95E50AB2D`。
- 画幅处理：从书脊修订原件裁取`x=4, y=78, w=2040, h=612`，使用高质量双三次插值缩放到3840×1152；不增加、删除或重绘画面内容。
- 项目原件与运行时副本 SHA-256：`F5EF6288DFDDB5D3E5AA12F2A177E9145CC945FB1EBAE06AFBBFEF77FCD572DA`。
- 两次内置生成原件保留在本机 Codex 生成目录，项目内只保存完成书脊与版式处理后的可追踪副本。

## 最终生成提示组

首次生成：

```text
Use case: historical-scene
Asset type: fifth-act deployment formation illustration for a Chinese historical narrative game, extra-wide book spread
Input images: Image 1 is the style, season, terrain, and quiet pre-battle location authority; Image 2 is a secondary reference for troop scale, brushwork, armor, road geometry, and the later battle location only—do not copy its fire, smoke, combat, or victory state
Primary request: create a new high-oblique tactical panorama of the completed Bowang deployment immediately after Zhuge Liang's orders have been assigned, before any battle begins
Scene/backdrop: the same late-autumn Bowang terrain with a narrowing dirt road between low wooded slopes, dry reeds, sparse trees, concealed side paths, signal posts, and layered mountain haze
Subject: the deployment itself is the protagonist; a small disciplined lure detachment waits on the main road toward the distant approach, two larger ambush formations remain partly concealed on the left and right wooded slopes, unlit fire-start bundles and covered braziers sit near reed belts, paired signal posts occupy the ridges, and a clear withdrawal corridor remains open; all groups are stationary and awaiting orders
Style/medium: polished hand-painted Chinese historical narrative illustration; detailed ink-like linework over painterly gouache textures; tactile paper-friendly color and restrained realism; visually continuous with both references, never a modern infographic
Composition/framing: exact 10:3 ultra-wide panorama from a high oblique bird's-eye viewpoint; make the road, both ambush wings, signal positions, unlit fire zones, and withdrawal space legible through terrain and troop geometry without labels or arrows; reserve the central 5% vertical band for the book spine with only continuous road and terrain, no commander, face, banner, signal, or unique critical detail; keep essential content at least 4% from outer edges
Lighting/mood: quiet late afternoon before dusk, warm muted amber light with cool blue-gray mountain shadows; tense, disciplined, expectant
Color palette: ochre earth, dry reed gold, muted olive, weathered red-brown pennants, smoky blue-gray distance; no bright battle flames
Constraints: historically plausible late Eastern Han armor, shields, spears, banners, field equipment, and earthen roads; figures remain small within the landscape; no identifiable player character and no famous general close-up; visually explain coordinated deployment but do not encode a clickable solution
Avoid: no Chinese characters, labels, arrows, dotted routes, symbols, diagram boxes, UI, parchment border, glowing paths, color-coded answer, active combat, charging riders, enemy breakthrough, fire, flames, smoke, casualties, blood, corpses, cheering, victory pose, fantasy armor, anime, photorealism, 3D rendering, watermark
Invariants: generate a new fifth-act deployment view rather than editing or compositing the reference images; preserve their visual identity, late-autumn location, troop scale, painterly finish, and historical tone while keeping the scene entirely pre-battle
```

书脊修订：

```text
Use case: precise-object-edit
Asset type: fifth-act deployment formation illustration for a Chinese historical narrative game, extra-wide book spread
Input images: Image 1 is the edit target and full visual authority
Primary request: clear the exact central book-spine band without changing the deployment concept
Change only: move the soldiers, horses, flags, and poles currently occupying the exact center of the foreground road into two compact waiting columns immediately to the left and right of the road centerline, so that the central 6% vertical band contains only continuous empty dirt road from foreground through the valley; remove any flagpole or face that still crosses that central band
Preserve exactly: the high-oblique viewpoint, mountains, road shape, lighting, late-autumn vegetation, left and right concealed ambush forces, both signal towers, unlit fire-start bundles and covered braziers, troop scale, historical armor, painterly ink-and-gouache style, color palette, tense pre-battle mood, and all outer composition
Composition/framing: keep the ultra-wide panorama; the two shifted lure columns must remain visibly part of the road deployment but must not create a new central hero or symmetrical ceremony; preserve useful negative space through the center for the book gutter
Constraints: no new text, labels, arrows, icons, glowing route, fire, smoke, combat, casualties, famous-general close-up, UI, border, or watermark
Invariants: edit only the central road detachment and the pixels needed to reconstruct the empty road beneath it; keep every other part of Image 1 unchanged
```

## 验收记录

- 内容自检：主路待命队、两翼伏兵、成对信号塔、未点燃引火物和撤路可读；无火、烟、交战、胜果、文字、箭头或玩家形象。
- 风格自检：晚秋地貌、道路、山色、兵甲尺度、墨线与暖褐色调延续两张既有博望图；第五幕部署与第六幕战前、战后可以被识别为同一地点的连续状态。
- 技术自检：项目原件与运行时副本哈希一致；PNG头记录为3840×1152；书脊中央为连续空路，没有人物、旗杆、信号或唯一关键信息。
- 浏览器验收：生产构建副本哈希一致；本地生产预览在1920×1080与872×1123窗口均成功解码为3840×1152，画面无拉伸，中央道路、两翼伏兵、信号塔和未点燃引火物完整可见。截图位于不提交的`output/playwright/act5-bowang-deployment-*.png`；原始图片页唯一控制台错误为浏览器请求不存在的`favicon.ico`，与资产解码无关。
- 未完成验收：本次未为了看图运行真实 AI 第五幕流程，因此尚未在实际书册页复核纸签遮挡与长期试玩观感；最终风格、发行权利与实机书页观感仍由项目负责人确认。
