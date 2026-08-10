# ai-gateway

AI与未来社区服务的安全边界。当前已实现可注入供应商的HTTP核心：严格解析意图候选与人物表达请求、精确CORS、请求大小与超时限制、`RequestId`幂等、供应商响应二次校验、验证完成后生成NDJSON，以及不记录玩家全文的结构化日志接口。

游戏客户端只能调用本项目网关，不直接持有或调用模型供应商密钥。第三幕世界模拟要求浏览器配置真实网关地址；没有真实网关时入口保持不可用，不使用固定模板冒充可玩剧情。

当前已提供DeepSeek兼容HTTP provider适配器和仅限本机的启动脚本。供应商密钥默认从Git忽略的`.local/ai-provider.json`读取，也可以用`--config`注入其他本机路径；配置使用`provider`判别字段，新增供应商时继续通过`AiGatewayProvider`端口接入。仓库不保存真实密钥、托管域名、访问控制或分布式预算/限流存储。离线单元测试只能在测试文件内注入显式测试替身以验证契约与失败路径；第三幕体验验收必须通过真实provider完成。

从已有本机配置导入一次后，`npm run dev:act3-live`会自动启动网关和已绑定该网关的游戏开发服务器：

```powershell
npm run ai:config:import -- --from C:\path\to\config.local.json
npm run dev:act3-live
```
