# 公共接口契约 v0.5

> 现行基线：六幕WorldState/Save v8、AiSceneArbitration v3、AiWorldEvolution v14、CampaignActionEvidence v1与NarrativeSummary v1。历史接口版本及其取代关系保留在ADR中，不在现行标题继续沿用旧版本号。

## 原则

代码真值位于`packages/contracts/src/`。新世界模拟遵循ADR-0012与ADR-0013；本文件取代旧`draft-005`固定切片的章节bundle、候选分类、逐字对白流和阅读游标说明。

## 稳定ID

- ID使用小写ASCII、数字、点、短横线或下划线；中文显示文本不作为ID。
- `chapterId`、`actId`、`sceneId`、`characterId`、`locationId`、`requestId`、`commandId`、`eventId`和`slotId`进入存档后不得复用为另一语义。
- 删除内容时保留明确墓碑或拒绝策略，不让旧ID静默指向新经历。

## WorldState v8

`WorldState v8`是可序列化的六幕世界真值，在既有连续性状态上包含：

- 当前幕、场景、叙事进度和世界修订号；
- 暂停状态与原因；
- 地点、人物位置、在场状态和玩家职责；
- 每个人物自己的有来源知识、信念、意图、承诺、未决事项、情绪、内部信任、质性态度与长期记忆；
- 历史吸引子进度、已确认事实、待处理机会和只追加事件日志；
- 已处理玩家命令，以及可恢复的活动现场节拍、根触发事件、计划回应者与已完成人物。
- 四项0—100整数指标`insight / execution / coordination / integrity`，以及逐项只追加变化证据；
- 玩家角色知识集合，和每个事件的`character_experience / reader_interlude`可见范围；
- 当前幕开始时刻、跨幕职责、每幕结构化结算与幕记状态、最终传记状态和整章完成状态。

玩家原话作为`player`事件原样写入日志，并由玩家在提交时明确选为`player_utterance`或`player_action`。前者是当前同地点全部在场人物可听见的公开发言，后者是与眼前环境互动的行动表达；两者都不自动证明自述为真，也不自动成为已完成效果。AI文本只有通过提案校验并成功提交后才进入日志；未接受提案、隐藏推理和完整提示词不保存。

每次提交产生单调递增的世界修订。重复命令幂等；基于旧修订的迟到AI响应必须拒绝，不能覆盖新状态。

指标常规变化只接受`±3 / ±5 / ±8`并截断到0—100；补救恢复`+3`或`+5`但不删除失败证据。观察、准备、沟通、克制证据分别只映射洞察、身手、协同、信义，补救沿用被修复证据的指标。领域不计算总评分、不平均四项，也不把公开评价或人物内部信任改写成信义。

`reader_interlude`事件不得直接指向玩家角色、成为玩家知识来源或进入人物AI可观察事件。第四幕完整隆中对可以使用该范围给现实读者展示；刘备会后转述必须另立`character_experience`来源，才能进入亲卫知识。

## 历史吸引子

六幕内容包只声明`hard / elastic / free`吸引子及其前置、叙事时间窗口、不变量、允许偏差与桥接要求，不保存固定对白。

- `hard`：节点必须发生，但过程可变；
- `elastic`：保留意义，时间、地点、形式与参与者可以在允许范围内变化；
- `free`：原著空白，只声明世界约束，不声明固定流程。

六幕只有徐庶离开、诸葛亮出山和博望公开首胜三个`hard`节点。各幕已经确认的其他必经事件必须继续保留，但全部登记为`elastic`里程碑；不得为了完成本地流程把它们提升为`hard`，也不得把吸引子逐一暴露成玩家选择按钮或固定检查点。

临近最迟时间且前置未满足时，运行时只允许生成可信桥接提案；桥接仍不合法则暂停，不瞬移、不失忆、不播放预写剧情。

## AI现场仲裁端口

`WorldAiPort.arbitrateScene()`接收`AiSceneArbitrationRequest v3`。触发事件和近期公开事件都显式携带规范`kind`；仲裁器必须把玩家已选的`player_utterance / player_action`当作权威表达方式，只理解其中具体交际功能，不再从中文措辞反推“做 / 说”。请求其余部分只包含场景目标、当前单链节点的历史压力，以及同地点在场候选人的公开角色、基础关系、质性态度、活动意图摘要、反应倾向和是否被叫到/最近交谈/现场主责/已经回应等标记。它不得包含候选人的私有信念、知识、承诺或记忆。

响应先给出`speechAct / responseNeed / sceneContinuation / continuationEventId / silenceReason`，再给出有序的0—2个回应者。`role`最多一个`primary`和一个`interjector`；明确被叫到的人通常回应但不是强制。`sceneContinuation`声明本轮应暂缓、可在回应中顺势发展，或即使无人回应也由现场主责继续。仲裁器不生成对白、行动、事实或状态效果；本地只验证修订、承接事件、候选、在场、去重、数量和字段自洽，不使用中文关键词重新判断玩家意图，也不为正常空回应再调用一个内容复核AI。

## 玩家行动质性证据评估端口

`CampaignActionEvidencePort.assess()`是独立于现场仲裁、人物世界演化和叙事总结的供应商中立端口。它用于理解自由输入在当前职责现场实际提供了什么质性证据，而不是替玩家从预写选项中选答案。只有对应`activeInteraction`已经完整结束后，投影才能暴露`pendingEvidenceInteractionId`并调用此端口；只保存了玩家行动表达、但行动结果或人物回应仍未提交时不得提前评估。

请求绑定请求ID、世界修订、互动ID、幕/场景、玩家原话事件、相关可见事件的稳定ID/行动者/文本、当前职责、现场目标、职责边界和可选补救引用。不得发送未来吸引子、隐藏阈值、其他人物秘密、完整存档、候选路线或现场允许类别表。

响应最多提出一项证据，类别只使用全章统一词汇：

- 质性等级：`minor_failure / clear_failure / severe_failure / limited_effective / reliable / critical_contribution`；
- 支持该判断的请求内来源事件ID；
- 简短、玩家可理解的理由；
- 是否需要职责内补救，以及可观察的局部风险类别。

响应不得包含指标ID、数值增减、胜负、硬节点状态、职责完成等级、声望结算、存档操作或新内容事实。本地提交前必须重建并逐字段绑定规范请求，验证请求ID与修订、互动、来源引用、职责、补救引用和幂等；随后才按全局类别映射指标，并把六个质性等级分别变为`-3 / -5 / -8 / +3 / +5 / +8`。任何正向评价都只形成行动与指标证据，不自动写入现场预设事实。

## 现场仲裁与单链吸引子

`AiSceneArbitrationRequest / Response v3`不创作台词，只在玩家已明确选择的`player_utterance / player_action`模式内判断具体交际功能、是否需要人物回应、0—2名有序回应者，以及`sceneContinuation`：

- `hold`：处理必要回应后停在当前现场，不主动推进；
- `may`：人物可以在回应玩家的同一份世界响应中自然地顺势推进，但不强求；
- `continue`：完成必要回应后继续现场；即使无需专门回应，也安排当前在场的`scene_lead`继续。

该枚举描述现场承接意图，不直接授予吸引子完成权限；历史推进仍单独服从`mayAdvanceAttractor`、结构化机会与本地规则。

六幕每幕只有一条按前置关系排列的吸引子链。运行时只向模型暴露当前一个`hard / elastic`吸引子，不计算多个吸引子的竞争权重；`free`表示两个节点之间的开放现场空间，不登记为阻塞节点。每幕可以声明若干有稳定ID的状态驱动互动钩子；钩子只描述冲突、风险、事实、未知、权限和激活/失效窗口。运行时从当前合法钩子中确定一个主要现场，数组位置不形成任务链，未触发和已失效钩子不阻塞结算。互动钩子是否收束与历史吸引子是否满足分别验证；同一轮只有在可见结果独立满足当前吸引子时才可同时推进，二者不存在固定一一映射。当前节点的压力仍由本幕叙事时间与`targetTimeMs / latestTimeMs`投影，但压力不授权瞬移、批量满足节点、改写人物所有权或切换隐藏路线。

## AI世界演化端口

`WorldAiPort.evolveWorld()`接收严格解析的`AiWorldEvolutionRequest v14`。v13请求继续按严格版本策略拒绝；Save v8形状不变，运行时只重新构造v14请求：

- 当前章节、幕、场景、世界修订和叙事进度；
- `visibleEvents`与`replyToEvent`中每个规范事件的`kind`；`player_utterance`按公开发言承接，`player_action`按可观察环境行动承接，不得互相改写；仲裁器对前者不得返回`action`，对后者必须返回`action`并安排可见结果回合；
- `player_reply / observer_reaction / npc_reply / story_advance / autonomous_action`回合模式，以及内部可存档的`primary / interjector / followup / scene_lead`节拍角色；
- `responseExpectation: required / optional / none`与仲裁继承的`sceneContinuation: hold / may / continue`；前者说明是否需要回应，后者分别要求处理必要回应后停在当前现场、允许自然时顺势推进但不强求，或在必要回应后继续现场；
- 当前单一吸引子上下文和`mayAdvanceAttractor`权限；现场继续不等于自动获得历史节点推进权限；
- 当前AI主责人物`actor`的身份、地点、完整人物档案（性格、价值、创作禁区、说话方式、称谓指导和条件反应）、基础关系、质性态度、内部信任、知识（含其已知事实值）、信念、意图、承诺、未决事项与情绪；普通响应由其拥有行动，`player_action_result`中其只担任见证者与反应者；
- 所有同地点已在场NPC（主责`actor`除外）以及内容声明由本轮建立的人物都进入`supportingActors`，每名配角各带自己的完整人物快照、交互义务、允许效果和连续性新建ID；当前安全上限八名，运行时不得按存储顺序静默截取；`requiredSceneSpeakerIds`只列出本次微场景必须形成具名回应的人物；
- 同地点`presentCharacters`的稳定ID、显示名与公开身份；该名单只校准现场感知，不暴露其他人物的私有知识、信念、意图、承诺、关系或记忆；
- 同地点已在场NPC除主责人物外全部在`supportingActors`中携带各自私有上下文，因此都可选择具名开口；人物数组顺序和仲裁是否强制其回应不改变这项资格，缺席人物仍不因此获准；
- `encounterableCharacters`只列本地内容规则允许当前动作建立的附近人物；它不是已在场名单。只有允许动作与接受响应的`establishCharacterIds`完全匹配，人物才在该事件后进入`presentCharacters`；若该人物还要在同一有界现场发言，他必须同时携带完整`supportingActors`档案，且每个允许动作都建立他；
- 该人物能观察、获知或记住的规范事件流`visibleEvents`；人物记忆用于筛选事件，事件正文只在该数组中发送一次，`replyToEvent / latestPlayerEvent / lastActorEvent / continuationBoundary`在供应商输入中只保留稳定ID；
- 本地当前允许的动作及每个动作可用目的地；当前主要钩子的约束只携带冲突、风险、权限边界和玩家既有影响承接要求，不携带幕内标题、标准目标、固定结尾、玩家候选行动或到原著节点的一一映射；
- 本轮允许的结构化效果，以及历史、知识、在场和连续性约束；
- 通用`followup`上下文：可回答的同地点人物、已经安排的人物和本轮剩余回应名额；
- `continuityCreationIds`提供本轮每类至多一个精确的新建ID，模型不得自行拼接权威ID；
- 可选的修复来源请求ID。

响应`AiWorldEvolutionResponse v14`只是一项结构化提案：动作标签、互斥的`resolution.kind`、`resolution.status`、有类型的有序公开`beats`、叙事时间推进、主责人物连续性候选、实际发言配角各自的`supportingActorUpdates`和目的地。结果类型只允许`scene_response / world_action_result / player_action_result`；状态只允许`success / partial / failed / refused / blocked / needs_clarification`。开放发言必须是`scene_response`，普通人物行动必须是`world_action_result`，专用玩家行动必须是`player_action_result`；非玩家`completion=required`动作只有`world_action_result / success`合法。响应不再包含完成标签或吸引子ID，领域层只从经过验证的动作、结果和稳定钩子/吸引子映射派生完成。它不会直接修改数值、胜负、职责等级或最终结算。除`player_action_result`外，多名批准人物可在一个有界微场景中按顺序开口，但动作、目的地、钩子解决和历史推进仍只属于主责人物。`player_action_result`的行动所有者是玩家：第一拍必须是`action_result`阶段的`stage_direction`，人物台词只能随后反应；响应不得移动、解决互动钩子、推进吸引子、要求玩家立刻再输入或提交人物连续性效果。每项`stage_direction`必须携带`depictedCharacterIds`，列出本拍实际可见、正在行动、被观察或处于具体位置的人物；合法值只来自当前在场、`player`和本轮结构化建立人物。旧存档缺失该字段时按空清单读取，不从自由文字反推人物身份。事件受众是各段明确受众按出现顺序去重后的并集；每个人物的新承诺必须由自己的具名台词建立。`nextDecisionInMs`只作为兼容字段存在，运行时不接受AI返回值控制调度。

多人微场景不锁定开口或收束次序。主责`actor`拥有本轮行动、目的地、历史推进和主要效果，但任一批准人物都可以成为最后发言者；本地不会从说话人顺序推断场景是否已经自然结束。声明`playerResponseExpectation=requested / duty_required`时，最后一项仍必须由任一批准人物明确面对`player`，之后不得再有节拍。既有NPC交互义务继续依据稳定`interaction.obligationId`与解决枚举验证。该调整不改变Save v8形状。

生成提示要求每个scene剧本项承担清楚的现场功能，例如回答、附和、拒绝、情绪反应、命令、行动、观察或过渡，并尽量给玩家增加新的可感知信息；必要的短确认仍可成立。节拍数量、简短`delivery`、承接近期事件和避免冗余字段属于软质量目标，不是剧情提交门禁。供应商边界允许最多24个节拍、每段2000字及80字状态备注的资源安全范围；超过该范围才按异常体量拒绝。硬门禁只用于会改变状态所有权或破坏一致性的内容：互斥结果槽、结果类型与状态、请求与修订、批准说话人、必需回应者、在场与受众、允许动作和目的地、互动交棒、知识与连续性来源、读者过场隔离、互动钩子单次解决、职责/指标/历史结算权限及可复算存档引用。`story_advance`依靠最新世界状态、当前吸引子、合法钩子与必需动作结果继续演化，不依靠固定机会顺序；本地不比较剧情文本、相似度、引号、冒号、关键词或正则。人物自然措辞、自由旁白、分段数量、语气备注、相邻事件文字相同和轻微长度偏差不得单独造成剧情暂停。

`allowedAction.kind`描述本轮允许提交的世界行动语义，`allowedAction.presentation`声明响应必须包含的主要剧本节拍类型；二者不能互相推断。普通动作属于主责人物，专用`player_action_result`属于玩家。`beats`按数组顺序保存并公开，允许`dialogue / stage_direction / ambient_voice`。批准人物可以有多段台词，台词节拍显式携带`speakerId + addressedCharacterIds + text`，并可选携带简短`delivery`；人物一旦开口，完整台词应进入自己的`dialogue.text`。`stage_direction`保留动作、神态、环境、可见文字、时间与结果等自由旁白。玩家是当前现场的正式参与者，人物确实对玩家本人说话时，`addressedCharacterIds`使用保留值`player`；声明等待玩家时，最后一个节拍必须是该具名台词，之后不得继续。每个节拍以`current_scene / action_result`绑定来源或结果现场；进入结果阶段后不得返回来源阶段。本地依赖节拍类型和结构化效果验证，不从中文引号、问号、称谓或动作词猜测声音。

供应商私有响应不必直接复刻公开`beats`。当前DeepSeek适配器要求同一次生成在`scene`中只返回`sceneResponse / worldActionResult / playerActionResult`一个槽；`sceneResponse.screenplay`只属于当前现场，`worldActionResult.before / result`分别属于行动结果之前与已经形成的结果，`playerActionResult.result`全部属于玩家行动结果。私有剧本项不返回`phase`，并从`stageDirection / characterDialogue / ambientVoice`中选择且只选择一个语义槽位；`characterDialogue`必须显式携带请求批准的`speakerId`，`stageDirection`必须显式携带`depictedCharacterIds`与`text`，不接受会丢失人物身份的裸字符串或仅含`text`对象。网关由结果槽确定性规范化公开阶段与`beats`，不检查中文内容、标点、称谓或句式，也不增加成功路径AI调用；Save v8无需改变形状。

人物知识账本约束具体世界事实的来源与归属，不充当模型一般知识的逐条白名单。供应商可以在符合人物`authority`、档案能力和历史语境时，把专业领域一般知识用于`characterDialogue`中的解释、判断或条件性推断；把通识应用到眼前特定现象但缺少人物知识、信念或可见事件依据时，必须区分已知与推断，不能宣称为确定事实。此类台词本身不授权`knowledgeUpdates`、证据、承诺、世界修订、数值或结算；状态变化仍只接受请求中的结构化来源、允许效果和本地验证。玩家询问原因、原理或专业判断时，响应应提供新的机制、条件或可核验线索，不以改写问题或复述现象代替回答。该边界不增加本地中文关键词审查或额外AI调用。

本版本按用户决定暂不调用独立语义审阅AI。结构化契约能拒绝错误说话人、缺席受众、无台词的承诺/交棒、错误场景阶段和非法世界效果，但无法数学证明任意中文`stage_direction.text`没有隐藏人物引语。该边界必须公开保留，不使用关键词或正则扫描伪装成语义校验。

玩家是当前现场可被人物直接称呼的正式参与者。人物对玩家本人说话时，`addressedCharacterIds`使用保留值`player`；该值可进入公开事件与存档，但不能进入NPC专用的`responseRequiredFromCharacterIds`，也不会触发系统替玩家生成回答。不在场NPC仍须经过相遇建立后才能成为受众。

`addressedCharacterIds`只表示本轮明确对谁说话；`responseRequiredFromCharacterIds`表示其中0—2位同地点在场者必须立即回应。只要数组非空，响应必须同时声明`interactionObligationKind`为`answer / decide / perform / acknowledge / respond`之一。该能力属于每次人物生成请求，而不依赖玩家是否刚刚发言：开场、人物自主行动和场景行动同样可以建立义务。目标必须在`followup.eligibleCharacterIds`中、不能是当前行动者，声明交棒的行动者也不能同时离场。运行时按数组顺序追加`followup`回合，并以建立义务的公开事件作为`replyToEvent`生成`npc_reply`；被交棒者必须以`answered / accepted_by_action / refused / deferred / silence`声明本轮如何关闭义务，本地验证类型兼容、目标、来源与解决事件。拒绝、延期或沉默都可以是有效结果，普通提及不会建立义务；本地不再靠问号、称谓或等待类词语猜测是否存在义务。

六幕互动钩子可以用可选`encounter`声明当地人物ID和本次有界现场必须由本人承担的回应者ID。若钩子负责人尚未到达声明地点，运行时先只开放绑定唯一目的地的可见移动桥接；到达后，请求把当地人物同时列入`encounterableCharacters`和携带完整私有状态的`supportingActors`，唯一必需动作明确建立该人物，`requiredSceneSpeakerIds`要求负责人和指定回应者都亲自开口。只有这一个`world_action_result / success`完整形成相遇与交接，钩子及其当前吸引子映射才可提交。相遇事件、人物在场/地点、双方更新和历史效果原子保存；本幕场景移动只携带`participantCharacterIds`中的随行人物，已经建立的当地人物留在原地点。

章节内容把整幕名册`participantCharacterIds`与入幕实际在场名单`entryPresentCharacterIds`分开。入幕只按后者设置`present`与起始地点；名册中尚未登场的人不能进入普通`presentCharacters / supportingActors`，必须经上述结构化相遇建立后才取得发言资格。兼容Save v8的加载规范化只移除本幕尚无事件、交互或已满足归属节点证据的提前在场状态，保留已经实际登场的历史。

普通`story_advance`的`allowedEffects`为空，避免把移动、邀请或现场桥接误写成当前行动者的新知识、意图、承诺、事项或态度；只有章节动作契约明确要求本轮由行动者形成的连续性才开放相应效果。承诺的建立权限、接收者、稳定ID和生命周期由结构化字段校验；文本由提示词负责表达一致性，但本地不使用第一人称关键词或正则决定承诺真值。

人物的结构化`locationId`不是“已经出现在玩家眼前”的同义词。章节内容条件先决定人物是否可被本轮相遇动作建立；已接受事件把人物写入`establishedCharacterIds`并更新出场事实后，人物才标为`present`并加入后续公开名单。名单外人物仍可作为知识或谈话对象被提及，但不能成为`addressedCharacterIds`；本轮新人物只有在完整档案、批准配角和动作建立三重授权同时成立时，才能在建立相遇后的剧本项中成为受众或说话人。第三幕留书现场因此必须在草庐建立诸葛均，并由他在同一个有界现场亲自确认接信；不能让他在归途凭空出现，也不能因为他已在草庐出现就随刘备一行移动。

本地提交前必须验证：

1. 请求ID与世界修订仍匹配；
2. 行动者在场、具备行动能力且只使用自己的知识；
3. 动作标签和目的地属于请求白名单；
4. 证据、知识、意图、承诺、未决事项与态度变化属于本轮允许效果并引用权威ID；
5. `resolution.kind / status`与所选动作匹配；只有经过验证的`world_action_result / success`、尚未消费的当前钩子、显式吸引子映射、已满足前置与本轮推进权限可以派生钩子或吸引子完成；
6. 地点变化、时间推进、读者过场隔离和三个硬边界的状态所有权合法；
7. 除`player_action_result`外，一份响应只形成一名主责人物拥有的一项世界行动；批准配角只在同一有界微场景内发言并提交各自受限连续性，不得形成第二项世界行动。发言收束次序不改变行动所有权，任一批准人物都可以自然结束微场景。
8. 显式玩家行动只能选择`player_action_result`，先呈现结果再允许人物反应，且不得借该结果隐式移动、解决钩子、推进历史或写入人物连续性。

自然措辞是否精彩、某段台词是否“像原著”、轻微篇幅偏差和相邻事件是否文学上重复，均由提示词与人工试玩把关，不作为本地拒绝条件。本版本不增加相似度过滤、关键词黑名单、重复文本截断或额外AI审核调用。

首次非法提案会带有限校验反馈重试一次。再次非法、超时或断网时，世界以`ai_failure`暂停并保留最后有效状态。生产、预览和开发运行时没有Mock、默认动作、固定对白或预写剧情兜底。

百炼和 DeepSeek 的兼容适配器只位于`apps/ai-gateway`组合边界，使用HTTPS、服务端/本机密钥和JSON对象响应。浏览器只访问本地或部署后的供应商中立网关；供应商配置与密钥不得进入浏览器包。

## NarrativeSummary v1

`NarrativeSummaryPort`接受`NarrativeSummaryRequest v1`并返回`NarrativeSummaryResponse v1`。请求只包含本地冻结且带稳定来源ID的事实；事实类别覆盖三个硬节点、关键行动与取舍、职责结果、补救、公开评价、指标变化和代价。响应只能引用请求内来源，必须覆盖全部必写事实，不得返回状态效果、指标、知识、关系或结算修改。

- `act_recap`：建议以100—180字为简短幕记的生成目标；
- `campaign_biography`：《无名亲卫小传》建议以700—1000字为生成目标，使用第三人称简洁史传体；
- 两类字数区间都只用于生成提示，不参与响应有效性判断，不因偏短或偏长触发修复调用；结构、来源覆盖、事实边界及传输层响应大小仍严格校验；
- 禁止补造亲卫姓名、性别、出身、功劳、关系或未提供事实；
- 成功文本与来源引用随v8存档冻结，重载不重新生成；
- 幕记生成失败保存事实清单和`pending_prose`状态，不回滚本幕结算，也不阻断下一幕；最终传记须等六份幕记全部成文后生成。

## Save v8

`WorldSavePort`保存`WorldSaveEnvelope v8`：槽位ID、内容版本、创建/更新时间与完整`WorldState v8`。读写都经过严格解析和JSON往返；不认识的版本、损坏数据、非法知识来源、断裂指标证据和槽位不匹配均拒绝。

campaign子状态继续以`completedOpportunityIds`和证据中的`opportunityId`作为Save v8兼容序列化名，值保存已解决钩子的稳定ID；`pendingPlayerResponse`保存当前等待来源与所有权。运行时不再依据数组位置或场景位置补造完成记录，也不新增现实等待时长、沉默计数或超时扣分字段。活动现场每次满25秒无新玩家事件时，可以用`world-action.campaign.player-inactivity.<hookId>`追加一条普通公开环境事件；同一钩子的连续次数只从最近一次玩家事件之后的现有事件日志确定性派生。已接受玩家事件继续进入事件日志和在场人物记忆，人物因此形成的信念、意图、承诺、未决事项、态度与信任，以及确定性证据、指标和代价都随同一存档保存，并进入后续AI或规则上下文。

浏览器存档端口只接受精确的`WorldSaveEnvelope v8`，不回退解析或迁移早期版本。应用启动并取得当前环境的单写入者权限后，确定性清除同一`saveNamespace`下的`world-save-v3`至`world-save-v7`、旧`save`和`cursor`键；操作可重复执行，必须保留`world-save-v8`以及其他环境和业务命名空间。目录不列出旧档，也不提供保留、迁移或逐槽删除入口；损坏或未来版本的v8记录仍按当前槽位错误显式呈现和处理。

关闭页面、返回目录和暂停会冻结已载入世界；重新打开时从最后一次有效修订恢复，不按现实离线时长补算。关闭会话不得把已经持久化的`ai_failure`等暂停原因覆盖为普通玩家暂停，否则重载后会丢失原失败原因和对应重试入口。玩家在目录明确选择“继续存档”后，若存档未暂停但仍有`awaiting_arbitration / awaiting_reactions / awaiting_scene_action`活动节拍，会话立即从该已保存阶段接续一次，不再要求第二次点击，也不重复已持久化玩家事件或人物回应；持久化`ai_failure`不使用这条自动接续，仍保留明确重试入口。六幕运行时的`awaiting_scene_action`没有直接执行分支，恢复时统一保留根玩家事件与`completedActorIds`重新仲裁；仲裁请求用旧完成标记排除已经回应的人物，提交新的`plannedTurns`时把`completedActorIds`重置为空，避免新计划被旧标记立即过滤。

## 运行时与浏览器会话

`packages/game-runtime`串行消费`WorldSavePort`并通过按`actId`注册的`ActWorldAdapter`运行六幕：

- 新建、载入、删除和提交都经过同一队列；
- 玩家事件先写盘并开启活动节拍，再请求独立现场仲裁；
- 仲裁结果写盘后，按顺序生成0—2次人物回合，并把`sceneContinuation`原样传入每次世界生成；`hold`不主动推进现场，`may`允许自然承接，`continue`要求在必要回应后继续。`responseNeed=none + sceneContinuation=continue`时只追加一次`scene_lead`回合，不再机械生成第二份正文高度重叠的现场行动请求；
- 人物响应另以`playerResponseExpectation: none / requested / duty_required`声明是否明确等待玩家；非`none`必须有直接面向`player`的台词，且不得与NPC跟进或必需动作并存。等待状态同时保存当前钩子的`ambient / player_owned`所有权；`duty_required`还必须绑定当前互动钩子和活动职责；
- 玩家自由输入涉及职责判断或行动时，先完成同一`activeInteraction`中的行动结果与相关人物回应；活动交互关闭后才投影`pendingEvidenceInteractionId`并请求独立质性证据评估。中断恢复遵循相同顺序，不能先评估尚未执行的表达；只有本地验证和固定映射完成后，证据、指标与职责进展才写盘；
- AI提案通过领域校验并写盘后才发布新视图；
- 写盘失败不发布未持久化状态；
- 暂停会作废在途请求，迟到响应无法提交；
- 无在途请求且未暂停时，`CampaignWorldRuntimeView.action.automaticAdvanceDelayMs`提供下一次调度：所有活动现场为25,000毫秒，本幕可结算时为0，幕记、页面不可见、离开游玩页或故障暂停时为`null`。人物本地`nextDecisionAtMs`与公共响应规范值同样使用25,000毫秒，供应商不能自行改变调度。未提交的自主请求允许被玩家输入中止；已经通过校验并写盘的结果不回滚；
- 普通自主回合围绕当前状态选出的一个主要钩子演化。玩家所有钩子没有连续不活动时仍只允许建立冲突、观察、回应或等待；第一次公开不活动只开放自然反应或一次催促，并强制`playerResponseExpectation=none`。最近一次玩家事件后第二次连续不活动时，只向AI提供当前钩子的必需解决动作，允许具备权限的NPC接管并形成新的可见结果；领域层可以提交钩子和显式映射吸引子，但不创建玩家行动证据、指标变化、态度、同意、拒绝或承诺。世界所有或共享钩子仍可由具备权限的人物形成可见变化。接受解决响应必须是经过验证的`world_action_result / success`；领域层从所选动作与当前钩子/吸引子稳定映射派生完成，不接受AI另报完成标签。公开节拍、地点、人物连续性和钩子/吸引子效果全部通过后才原子写入；否则按非法响应修复或冻结；
- UI只得到幕名、地点、连续事件、人物公开身份、质性态度、可见关系依据、职责、已发生历史节点、当前幕对应的完整原著回目与暂停/完成状态；不得得到幕内钩子标题、固定目标、内部信任、他人秘密或未来吸引子。
- 每幕适配器声明地点、人物入场、吸引子、合法行动语义、进展、验证规则、结算、投影和转幕；不得声明剧情选项、路线或现场证据类别表，通用运行时不得使用幕号分支链。

同一浏览器命名空间使用单写入者锁；外部窗口修改会使当前会话冻结并要求重新载入。

## UI投影

剧情页只渲染一个连续现场：当前环境、玩家原话、一次有界多人微场景和必要后续行动按修订顺序出现；微场景内部按`beats`顺序逐项揭示。一个`sceneBoundaryKey`对应一个稳定跨页，全部同场记录进入左页正文滚动；右页固定为交互区。只有边界键变化才产生下一跨页，不得按中文长度、段落数或估算行数分页，也不得因同场新事件到来而重排旧书页。页面不得自动追逐新文字、重复环境卡、显示世界时钟或根据中文关键词决定地点/剧情；现场摘要、整本书和右页操作区不滚动。

网关错误响应使用`{ error: { code, message, diagnostic? } }`，供应商边界必须保留可恢复类别：`provider_quota_exhausted`（额度耗尽，不自动重试）、`provider_timeout`、`provider_rate_limited`、`provider_access_denied`、`provider_unavailable`和`invalid_provider_response`。浏览器只将这些类别翻译为玩家可执行的说明，不展示供应商名称、HTTP状态或上游响应体。供应商修复后仍不符合结构化契约属于`invalid_provider_response`，不得误报为“服务不可用”。可选`diagnostic`只允许`stage`、`repairAttempted`、`initialIssue`和`finalIssue`四项有界信息；错误原因来自本地契约异常的安全化文本，不得包含模型输出、玩家原话、提示词、密钥或上游异常详情。普通结构化日志携带同一诊断与`requestId`；开发检查栏可显示最近一次诊断，但不得写入游戏存档或玩家书页。

世界响应的集合解析错误保留人物路径：配角字段以`supportingActorUpdates[index].<field>[index]`报告，不能误标成顶层字段；缺失必需回应时，错误列出实际缺少的稳定人物ID。世界契约修复请求附当前请求的一份逐人状态权限矩阵，明确`actor(characterId)`与每名`supportingActor(characterId)`各自的`allowedEffects`，并原样重申完整`requiredSceneSpeakerIds`。修复模型必须清空未授权的对应效果字段，并让每名必需人物通过自己的`characterDialogue.speakerId`具名开口；网关不静默删除已发言人物的越权状态，也不以旁白或他人转述补齐必需回应，最终提案仍走完整契约与领域权限校验。

本地执行`npm run dev:campaign-live`时，AI网关把隐私安全结构化事件追加到仓库内`.runtime/logs/ai-gateway.ndjson`；`.runtime/`不进入Git。普通日志每行包含`loggedAt`、路由、状态、错误类别、请求ID、尝试次数、缓存结果和有界诊断，不记录提示词、玩家文本、模型响应、密钥、上游响应体或原始网络异常。上游非成功HTTP只以`provider_http`和数字状态记录，传输失败只以`provider_transport`和通用说明记录。

同一仅限本机的启动器另外把JSON解码失败或契约校验失败的AI原始回复追加到`.runtime/logs/ai-gateway-failures.ndjson`。每条包含`requestId`、路由、首次生成或契约修复阶段、结构修复次数、失败阶段、安全化原因、载荷种类和未改写的供应商回复；首次失败即记录，即使后续自动修复成功也保留。该失败日志不经`GatewayProviderDiagnostic / GatewayLogEvent`传播，不输出到终端、浏览器、遥测、存档或正式环境，也不记录提示词、密钥和发送给供应商的请求原文。由于模型可能复述玩家话语，此文件属于本机敏感诊断材料，不得提交或共享；不再需要时随`.runtime`清理。

`CampaignWorldRuntimeView`是六幕玩家界面的唯一输入；原`Act3WorldRuntimeView`只允许作为迁移期类型别名，不存在第二套状态或页面规则：

- 每条`WorldEvent`保存该事件被接受时的确定性目的地（无移动则为`null`），运行时据此重放地点、在场人物和观察的展示时间线；每条`Act3WorldEventView`直接给出`lineKind`、`speakerName`与该事件后的`scenePresentation`。翻到旧页时，页眉和左栏使用该页最后一条事件的现场展示，不继续显示最新页状态；渲染层不得按人物ID、事件文本或关键词猜测对白、旁白、系统记录、玩家原话或历史场景。
- 每条事件同时投影`sceneBoundaryKey`。分页器只在相同边界内填充左右页；下一个事件属于新场景或新地点时，当前右页宁可留空，也从下一书页开始新的页眉与侧栏上下文。
- `scenePresentation`直接给出幕名、此刻所见、在场人物名、当前职责、实体页码和自由介入文案；不提供幕内标题、阶段短签、固定目标或步骤总数；
- `duties`与`historyEntries`同时携带稳定ID和已确定的玩家显示文本，React不得另建职责或吸引子标题映射；`originalTextEntries`只包含当前幕对应的完整回目，并携带稳定ID、范围说明、原文段落、作品、回目、固定版本和来源。六幕映射为第36、36、37、38、39、39回，共用回目复用同一正文快照；这些内容不进入人物知识或AI上下文；
- `bookPages`按幕投影稳定阅读序列。每幕恰有一个`role=act_intro`的媒体页，携带上一幕真实幕记或第一幕故事起点；场景页携带只读`visual`，媒体页携带关联`narrative`。图片、策略图和占位只改变呈现，不改变领域状态；
- 人物关系投影只包含玩家可见的身份、基础关系、质性态度、已表现认知依据和公开未决事项，不暴露内部信任或人物秘密；
- 界面只按该投影选择既定V3语义组件并派发动作。改变显示语义必须先修改运行时类型、投影契约与契约测试，不能在页面中增加临时适配器或章节关键词分支。

投影新增当前幕、整章进度、四项精确指标与证据、跨幕职责、公开未决、最近一次行动反馈、`awaitingPlayerResponse`、`automaticAdvanceDelayMs`、当前钩子声明的`miniGame`入口状态、是否进入幕记，以及幕记/传记状态。小游戏投影只提供稳定场景/玩法ID、玩家文案、`available / issued / consumed / technical_failed`状态和已提交结果摘要；React不得据此直接改指标或推进剧情。正式剧情投影不得提供幕内标题、固定目标、步骤总数或预写选择数组，剧情页不得渲染剧情选择按钮、候选行动卡、隐藏选项或“继续现场”；玩家只用自由输入介入。右上角暂停、异常重试、翻页、进入局部战局和进入下一幕属于流程/恢复动作，不是剧情选择；本幕出口满足后由会话自动结算和生成幕记，幕记页仍须玩家明确进入下一幕。React只按投影渲染，不按幕号、中文关键词、本地ID或图片文件名推断剧情语义。调度字段属于内存投影；等待来源、钩子解决和小游戏运行记录进入`WorldState / Save v8`的campaign子状态，缺失的新增运行字段读取为空数组，不得据场景位置推断完成状态。每幕共享公共投影和页面模板，不复制第三幕页面或建立幕级流程树。

## 小游戏与平台端口

小游戏通过`MiniGamePort`注入，Web默认关闭；配置了正式 HTTPS 构建 URL 后，宿主才在第一、六幕的声明钩子展示入口。iframe 只收发`MiniGameLaunchRequest`与`MiniGameHostEvent`，校验来源、版本、`runId`和结果白名单，不轮询 DOM、Canvas、小游戏`localStorage`或调试对象。退出操作先由宿主提供继续战斗/放弃战斗选择；确认放弃由领域层生成0分失败结果并按内容策略扣除指标，主游戏继续，不能标为技术失败。领域规则根据内容策略确定性修正指标与事实；启动、完成、放弃、失败和重试均不调用人物/世界/证据/幕记 AI，普通剧情只在已保存结算之后按原有调度需要请求 AI。Steam、Web、存储、社区、随机数、时间、音频和遥测继续通过端口注入。音效默认开启、效果音量70%；小游戏背景音乐启动音量默认为0。首次用户操作后解锁，设置不进入领域存档；重载不重播历史事件。遥测不得记录玩家自由输入、AI密钥、完整存档、小游戏内部状态或未接受提案。

## 版本策略

- 网络接口、存档、世界状态和小游戏结果分别版本化；
- 删除或改义字段属于破坏性变更；
- 增加字段必须明确默认行为和知识边界；
- 当前编码交付覆盖第一至第六幕连续Web版；章节差异只进入结构化内容和`ActWorldAdapter`。
