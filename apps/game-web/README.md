# game-web

正式玩家入口。ADR-0008已经确认采用React + Vite；首版只使用React本地状态，不引入路由、全局状态或组件库。

允许依赖公共契约、运行时、UI系统、章节内容和平台抽象；禁止依赖开发调试台、测试夹具和服务端密钥。

常用命令：

```powershell
npm run dev:game-web
npm run build:game-web
npm run build:game-web:preview
```
