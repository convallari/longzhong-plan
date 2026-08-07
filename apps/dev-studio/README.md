# dev-studio

内部开发工具入口。未来提供状态编辑、连续性检查、内容预览、AI异常模拟、最长文本和资源缺失检查。

该应用永远不进入正式玩家构建。

## UI灰阶原型

```powershell
npm run dev:ui-graybox
```

原型位于`ui-graybox/`，用于验证书册信息架构、通用页面、返回/抽屉/弹层和美术插槽，不是正式视觉稿，也不包含生产游戏逻辑。查询参数支持：

- `screen=chapter-opening|scene-panorama|portrait-moment|dialogue|event-inset|minigame|result`
- `focus=1`隐藏开发导航，只显示玩家画面；
- `annotations=0`隐藏尺寸与安全区标注。
