# 同事分享包

本项目的同事分享包必须来自 `main` 的已提交快照，不使用当前工作区的未提交文件。这样可以避免把实验代码、本机配置或调试入口带给同事。

运行：

```powershell
npm run share:prepare
```

脚本会生成 `share/longzhong-main-<commit>/`，并写入 `SHARE_MANIFEST.txt`。分享包包含可运行的 `apps/`、`packages/`、`config/`、根目录构建配置，以及现行产品、架构、设计、开发、测试和协作规范。

以下内容不进入公开分享包：

- `tests/`、`coverage/`、`dist/`、`node_modules/`、`.runtime/`、`.local/`、`.work/` 等开发或生成目录；
- `docs/work/`、`docs/review/`、`docs/presentation/` 等过程材料；
- `materials/` 中的原始美术、音频和策划交付件；
- 本地 AI 配置、密钥、日志和临时文件。

同事拿到公开分享包后，从根目录执行 `npm install`，再根据需要运行 `npm run build:game-web` 或 `npm run typecheck`。如需真实 AI 试玩，把负责人单独提供的 `ai-provider.json` 放到 `.local/ai-provider.json`，然后运行 `npm run dev:campaign-live`；不要把含密钥的副本提交到 Git 或上传到公共网盘。
