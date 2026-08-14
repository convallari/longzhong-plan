# game-web

正式玩家入口。ADR-0008已经确认采用React + Vite；首版只使用React本地状态，不引入路由、全局状态或组件库。

允许依赖公共契约、运行时、UI系统、章节内容和平台抽象；禁止依赖开发调试台、测试夹具和服务端密钥。

常用命令：

```powershell
npm run dev:campaign-live
npm run dev:game-web
npm run build:game-web
npm run build:game-web:preview
```

需要实际推进六幕现场时使用`npm run dev:campaign-live`。它会先启动真实AI网关，确认网关已经监听后，再在`http://127.0.0.1:5173`开放网页；若默认网关端口被旧进程占用，会自动选择相邻空闲端口，但保持网页来源不变，因此不会另开一套浏览器存档。

`dev:game-web`只启动网页，不能用于需要AI回应的现场试玩。若现场提示无法连接，保持页面不关闭，重新运行六幕启动命令后再使用页面内的恢复操作；原话和最后有效世界状态不会因此被重写。
