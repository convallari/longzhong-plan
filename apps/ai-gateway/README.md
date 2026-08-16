# ai-gateway

AI与未来社区服务的安全边界。当前提供两个JSON端点：`POST /v1/ai/scene-arbitration`接收公开候选快照并只返回0—2个有序回应者；`POST /v1/ai/world-evolution`接收单个行动者的完整人物档案与私有连续性快照，以及同地点人物的公开在场名单，并返回一项结构化事件提案。公开名单不携带他人的知识、信念、意图、承诺、关系或记忆。两者都执行严格契约解析、精确CORS、请求大小与超时限制、`RequestId`幂等、供应商响应二次校验和不记录玩家全文的结构化日志。

仲裁提示词先判断交际功能、回应必要性、承接的公开事件和受限沉默依据，再判断谁需要反应；它不生成对白、行动或状态效果。问题或请求必须有主要回应者，空回应会额外复核。世界演化提示词区分`player_reply / observer_reaction / npc_reply / story_advance / autonomous_action`；观察者插话不能移动场景、完成硬节点或替任何人承诺。公开内容以有类型的有序剧本`beats`返回：同一当前行动者可在动作前后形成多个`dialogue`，但不能代替其他人物发言；`dialogue`明确保存受众和纯台词，`stage_direction`只承担可观察动作、环境、时间与行动结果，`ambient_voice`保存歌声、门内声音等可辨来源但不建立人物在场或互动义务。每个节拍还以`current_scene / action_result`声明页面场景归属。契约不靠中文关键词或引号猜测类型。任何人物回合向在场者提出必须即时回应的问题、决定或行动请求时，都必须用`responseRequiredFromCharacterIds + interactionObligationKind`显式登记；`npc_reply`再以受限结果枚举关闭义务。`encounterableCharacters`只是本地允许建立的附近人物，不能当作已经在场；`establishedCharacterIds`提交后才进入公开名单。供应商返回仍只是提案，游戏领域层拥有最终状态提交权；下一次决策时间由本地运行时确定，不采用供应商文本或数值。

当前没有增加第二次AI语义审阅。网关通过更窄的剧本字段、舞台说明180字/其它节拍360字上限、明确的说话人/受众/来源/场景阶段和一次契约修复降低混写概率；本地只验证结构化声明及世界不变量，不声称能够确定理解任意中文。若模型把台词内容错误写进`stage_direction.text`但仍满足外层结构，现阶段仍可能漏过，不能用引号、关键词或正则补丁冒充语义理解。

请求时机、输入/输出边界和当前完整系统提示词记录在`docs/architecture/AI_SCENE_SCHEDULING_AND_PROMPTS.md`；可执行文本仍以provider源码为准，修改提示词时必须同步该文档与契约测试。

游戏客户端只能调用本项目网关，不直接持有或调用模型供应商密钥。第三幕世界模拟要求浏览器配置真实网关地址；没有真实网关时入口保持不可用，不使用固定模板冒充可玩剧情。

当前已提供DeepSeek兼容HTTP provider适配器和仅限本机的启动脚本。供应商密钥默认从Git忽略的`.local/ai-provider.json`读取，也可以用`--config`注入其他本机路径；配置使用`provider`判别字段，新增供应商时继续通过`AiGatewayProvider`端口接入。仓库不保存真实密钥、托管域名、访问控制或分布式预算/限流存储。离线单元测试只能在测试文件内注入显式测试替身以验证契约与失败路径；第三幕体验验收必须通过真实provider完成。

provider适配器只向网关传播有限的失败类别：访问配置、限流、不可用和响应无效。网关再转换为稳定公共错误码；上游响应体、密钥、原始异常文本和玩家原文不得进入浏览器响应或日志。HTTP成功但JSON不可解析，或结构化修复后仍不符合契约，统一属于`invalid_provider_response`，不能伪装成普通不可用。该错误可以携带有界的`diagnostic`：只含失败阶段、是否进行过一次结构修复，以及修复前后的本地契约错误；不得包含模型原文、提示词、玩家文字或任意上游异常详情。开发环境把同一诊断写入结构化网关日志，并显示在书页外的开发检查栏；它不进入领域状态或存档。

从已有本机配置导入一次后，`npm run dev:act3-live`会自动启动网关和已绑定该网关的游戏开发服务器：

```powershell
npm run ai:config:import -- --from C:\path\to\config.local.json
npm run dev:act3-live
```
