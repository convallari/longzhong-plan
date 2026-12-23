# ai-gateway

公开试玩使用百炼北京地域的兼容接口。托管端设置 `DASHSCOPE_API_KEY` 和 `DASHSCOPE_MODEL`，对应本机配置的 `apiKey` 和 `model`。本机选择 `bailian-compatible`，将 `baseUrl` 设为 `https://dashscope.aliyuncs.com/compatible-mode/v1`。切换前确认具体快照有免费额度且已开启用完即停。网关不自动切换模型。旧 Worker 的 `DEEPSEEK_*` 配置不能直接用于新部署。额度耗尽返回 `provider_quota_exhausted`，不触发模型重试。

AI与未来社区服务的安全边界。当前提供两个JSON端点：`POST /v1/ai/scene-arbitration`接收公开候选快照并只返回0—2个有序回应者；`POST /v1/ai/world-evolution`接收一名行动主责人物与最多两名本地批准配角各自的完整人物档案、私有连续性和受限权限，以及同地点人物的公开在场名单，并返回一项有停止点的结构化微场景提案。每个人物只能使用自己的私有快照；公开名单不携带未批准人物的知识、信念、意图、承诺、关系或记忆。两端都执行严格契约解析、精确CORS、请求大小与超时限制、`RequestId`幂等、供应商响应二次校验和不记录玩家全文的结构化日志。

仲裁提示词先判断交际功能、回应必要性、承接的公开事件和受限沉默依据，再判断谁需要反应；它不生成对白、行动或状态效果。问题或请求必须有主要回应者，空回应会额外复核。世界演化提示词区分`player_reply / observer_reaction / npc_reply / story_advance / autonomous_action`，并把无需玩家中途介入的已选回应者合并进一次请求。公开内容以有类型的有序剧本`beats`返回：`characterDialogue`显式携带批准人物的说话人和受众，`stageDirection`保留可观察动作、神态、环境、时间、可见文字与行动结果等自由旁白，`ambientVoice`保存不归属于批准人物的现场声音。主责人物仍独占行动、目的地、历史推进和完成声明，实际发言的配角各自提交受限连续性更新。每个节拍以`current_scene / action_result`声明页面场景归属；声明等待玩家时，最后一项必须是指向`player`的台词。契约不靠中文关键词、引号或冒号猜测类型。新交互义务仍必须结构化登记，既有多人义务可在同一微场景中分别关闭。供应商返回仍只是提案，游戏领域层拥有最终状态提交权；下一次决策时间由本地运行时确定。

当前没有增加第二次AI语义审阅。网关通过互斥语义槽位、批准说话人、必需回应者、受众、来源、场景阶段和一次契约修复降低混写概率；本地只验证结构化声明及世界不变量，不声称能够理解任意中文。合法自由旁白不会因引号、冒号或表面措辞被误杀。若模型把人物台词错误谎报为`stageDirection.text`但仍满足外层结构，现阶段仍可能漏过，只能依真实试玩评估是否需要独立审阅，不能用引号、关键词或正则补丁冒充语义理解。

请求时机、输入/输出边界和当前完整系统提示词记录在`docs/architecture/AI_SCENE_SCHEDULING_AND_PROMPTS.md`；可执行文本仍以provider源码为准，修改提示词时必须同步该文档与契约测试。

游戏客户端只能调用本项目网关，不直接持有或调用模型供应商密钥。第三幕世界模拟要求浏览器配置真实网关地址；没有真实网关时入口保持不可用，不使用固定模板冒充可玩剧情。

当前已提供DeepSeek与百炼的OpenAI兼容HTTP接入和仅限本机的启动脚本。供应商密钥默认从Git忽略的`.local/ai-provider.json`读取，也可以用`--config`注入其他本机路径；配置使用`provider`判别字段，新增供应商时继续通过`AiGatewayProvider`端口接入。仓库不保存真实密钥、托管域名、访问控制或分布式预算/限流存储。离线单元测试只能在测试文件内注入显式测试替身以验证契约与失败路径；第三幕体验验收必须通过真实provider完成。

provider适配器只向网关传播有限的失败类别：访问配置、限流、不可用和响应无效。网关再转换为稳定公共错误码；上游响应体、密钥、原始异常文本和玩家原文不得进入浏览器响应或普通网关日志。HTTP成功但JSON不可解析，或结构化修复后仍不符合契约，统一属于`invalid_provider_response`，不能伪装成普通不可用。该错误可以携带有界的`diagnostic`：只含失败阶段、是否进行过一次结构修复，以及修复前后的本地契约错误；不得包含模型原文、提示词、玩家文字或任意上游异常详情。开发环境把同一诊断写入结构化网关日志，并显示在书页外的开发检查栏；它不进入领域状态或存档。

仅本机`npm run dev:campaign-live`额外启用失败原文捕获，写入Git忽略的`.runtime/logs/ai-gateway-failures.ndjson`。JSON解码失败与契约校验失败都会记录；首次回复和自动修复回复分别带`requestId`、`generation`、`structuralAttempt`、`stage`和`issue`，`rawResponse`保存供应商原文。该文件不输出到终端、不回传浏览器、不用于遥测或正式环境，也不保存提示词、密钥和请求原文。模型可能在回复中复述玩家内容，因此它是本机敏感诊断文件，不得提交或共享。

从已有本机配置导入一次后，`npm run dev:act3-live`会自动启动网关和已绑定该网关的游戏开发服务器：

```powershell
npm run ai:config:import -- --from C:\path\to\config.local.json
npm run dev:act3-live
```
