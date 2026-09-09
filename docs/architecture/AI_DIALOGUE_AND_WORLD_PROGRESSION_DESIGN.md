# 《隆中对》AI 对话与剧情推进设计说明书

- 状态：现行设计说明
- 适用范围：六幕连续世界、NPC 对话、玩家自由输入、世界自治、AI 网关和存档恢复
- 代码边界：packages/contracts 定义接口，packages/game-domain 保存规则真值，packages/game-runtime 编排调用与存档，apps/ai-gateway 连接供应商
- 当前契约：WorldState / Save v8、AiSceneArbitration v3、AiWorldEvolution v14

本文以当前仓库实现为依据，说明如何复现本项目的 AI 对话和剧情推进机制。代码片段用于解释接口和顺序，最终以实际代码和契约测试为准。

## 1. 总体架构

本项目采用“AI 提案、本地确认”的分工：

- AI 负责理解现场、扮演人物、生成对白、描写行动、提出人物连续性变化。
- 本地领域规则负责确认人物权限、事实来源、地点、事件修订、历史吸引子、指标、胜负和存档。
- 渲染层只读取运行时投影并派发动作，不能直接修改世界状态。

一次完整流程如下：

```text
玩家选择“说/做”并输入
  -> 记录 player_utterance / player_action 事件
  -> 场景仲裁：判断交际作用、回应者和现场节奏
  -> 提交仲裁结果，建立有界微场景
  -> 世界演化：生成对白、行动和结构化效果提案
  -> 网关校验 + 领域权限校验
  -> 成功则原子写入；失败则保留最后有效状态并暂停
  -> 必要时独立评估玩家行动证据
  -> 本地规则映射指标、职责和局部结果
```

AI 的输出永远是提案，不是世界命令。AI 不得直接修改指标、胜负、历史节点、承诺、存档或最终结算。

## 2. 世界状态

### 2.1 WorldState

WorldState 是游戏规则唯一真值。至少包含：

```ts
interface WorldState {
  schemaVersion: number;
  contentVersion: string;
  chapterId: ChapterId;
  actId: ActId;
  sceneId: SceneId;
  revision: number;
  simulationTimeMs: number;
  paused: boolean;
  pauseReason: PauseReason | null;

  playerState: PlayerState;
  locations: readonly LocationState[];
  characterStates: readonly CharacterState[];
  facts: Readonly<Record<string, boolean>>;
  attractors: readonly AttractorState[];
  eventLog: readonly WorldEvent[];

  activeInteraction: ActiveInteraction | null;
  interactionObligations: readonly InteractionObligation[];
  campaign: CampaignState;
}
```

所有跨请求引用使用稳定 ID。事件、人物、地点、职责、互动、吸引子和请求不能使用显示文本作为主键。

### 2.2 NPC 状态

每个重要人物必须拥有可存档、可恢复的结构化状态：

```ts
interface CharacterState {
  characterId: CharacterId;
  present: boolean;
  locationId: string;
  knowledge: readonly KnowledgeState[];
  beliefs: readonly BeliefState[];
  intentions: readonly IntentionState[];
  commitments: readonly CommitmentState[];
  unresolvedMatters: readonly MatterState[];
  relationshipToPlayer: {
    attitude: RelationshipAttitude;
    trust: number;
    evidence: readonly TrustEvidence[];
    sourceEventId: DomainEventId | null;
  };
  emotionalState: string;
  memoryEventIds: readonly DomainEventId[];
  nextDecisionAtMs: number;
}
```

提示词中的人物资料必须由这些状态生成。承诺、关系、意图和关键记忆不能只存在于提示词，否则换场景、换幕或读档后会丢失连续性。

同一地点的 NPC 不共享私有知识。presentCharacters 只说明谁在场；每名人物仍必须使用自己的知识、信念、承诺和记忆上下文。

### 2.3 规范事件流

```ts
interface WorldEvent {
  eventId: DomainEventId;
  revision: number;
  kind: WorldEventKind;
  source: 'player' | 'npc' | 'world' | 'system';
  actorCharacterId: CharacterId | null;
  destinationLocationId: string | null;
  sceneContext: {
    actId: ActId;
    sceneId: SceneId;
    sceneBoundaryKey: string;
  };
  beats: readonly PublicBeat[];
  triggerEventId: DomainEventId | null;
}
```

玩家输入必须先写入事件，再请求 AI。这样玩家输入进入世界修订链，迟到响应可以通过 basedOnRevision 拒绝。

## 3. 历史结构与章节适配

### 3.1 hard、elastic、free

- hard：历史结果固定，过程允许变化。当前包括徐庶离开、诸葛亮出山、博望坡公开首胜。
- elastic：必须发生的章节里程碑，时间、地点、形式、参与位置和局部结果可以变化。
- free：里程碑之间的开放现场，不注册成固定选项或检查点。

博望公开首胜固定；玩家可以改变准备质量、职责、局部任务、伤亡代价、人物评价和个人结果。

### 3.2 单链吸引子

每幕只取一个当前吸引子，避免模型在多个隐藏目标之间自行选择：

```ts
interface AttractorState {
  attractorId: string;
  status: 'pending' | 'bridging' | 'satisfied';
  pressure: number;
  satisfiedByEventId: DomainEventId | null;
}
```

pending 表示仍可自然发展；bridging 表示已到达最迟叙事时间，需要可信桥接；satisfied 表示由已接受事件满足。

桥接必须通过可见因果完成，例如权责人物到场、阻碍被处理、公开信息建立或地点前置完成。不得瞬移、批量满足后续节点、让错误人物夺取原著主功或用固定剧情兜底。

### 3.3 章节适配器

章节差异进入适配器，不进入通用运行时分支链：

```ts
interface ActWorldAdapter {
  actId: ActId;
  currentHook(state: WorldState): CampaignHook | null;
  currentAttractor(state: WorldState): AttractorContext | null;
  buildAllowedActions(state: WorldState, actorId: CharacterId): readonly AllowedAction[];
  advanceAfterSceneAction(state: WorldState): WorldState;
  complete(state: WorldState): WorldState;
}
```

适配器可以声明地点、人物入场、合法行动、前置、结算和投影，不能声明固定剧情选项、正确答案表或依赖中文关键词的分支。

## 4. 玩家输入和场景仲裁

### 4.1 说与做

玩家输入类型由界面明确选择，不由 AI 猜测：

```ts
type WorldPlayerInputKind = 'player_utterance' | 'player_action';
```

player_utterance 表示对当前同地点所有在场人物公开说话；player_action 表示与眼前环境互动。切换输入类型不清空草稿。

### 4.2 仲裁器职责

玩家事件保存后，构造 AiSceneArbitrationRequest。仲裁器只读取公开身份、公开关系、活动意图摘要、当前事件和近期公开事件，不读取候选人的秘密知识和完整记忆。

核心响应：

```ts
interface AiSceneArbitrationResponse {
  contractVersion: 3;
  requestId: RequestId;
  basedOnRevision: number;
  speechAct: SpeechAct;
  responseNeed: 'required' | 'optional' | 'none';
  sceneContinuation: 'hold' | 'may' | 'continue';
  continuationEventId: DomainEventId | null;
  silenceReason: string | null;
  turns: readonly {
    actorId: CharacterId;
    role: 'primary' | 'interjector';
    reason: string;
  }[];
}
```

必须满足：

- player_action 必须识别为 action，并至少安排一名在场主责人物承载可见结果；
- 明确问题通常必须直接回答，不能用推进剧情代替回答；
- turns 最多两人，即一名主要回应者和一名插话者；
- hold 表示处理必要回应后停住；
- may 表示回应后可以自然承接；
- continue 表示无需玩家立即介入即可继续；
- 仲裁只安排回应者和现场节奏，不生成对白、结果或历史效果。

运行时顺序：

```ts
async function submitPlayerInput(
  commandId: string,
  text: string,
  requestId: string,
  inputKind: WorldPlayerInputKind,
) {
  const next = recordCampaignPlayerInput(state(), commandId, text, inputKind);
  await persist(next);
  return buildCampaignSceneArbitrationRequest(next, requestId);
}

async function commitArbitration(request, response) {
  const next = commitCampaignSceneArbitration(state(), request, response);
  await persist(next);
  return snapshot();
}
```

仲裁成功后，运行时按 plannedTurns 逐步请求人物微场景。一个微场景可以包含多个自然承接的节拍，但必须有清楚停止点。

## 5. 世界演化请求

AiWorldEvolutionRequest v14 必须提供人物、现场、权限和历史上下文：

```ts
interface AiWorldEvolutionRequest {
  contractVersion: 14;
  requestId: RequestId;
  chapterId: ChapterId;
  actId: ActId;
  sceneId: SceneId;
  worldRevision: number;
  simulationTimeMs: number;
  turnMode: TurnMode;
  sceneContinuation: SceneContinuation;
  interaction: InteractionContext | null;
  followup: FollowupContext;
  actor: ActorContext;
  supportingActors: readonly SupportingActorContext[];
  requiredSceneSpeakerIds: readonly CharacterId[];
  presentCharacters: readonly PresentCharacter[];
  encounterableCharacters: readonly PresentCharacter[];
  visibleEvents: readonly VisibleEvent[];
  replyToEvent: VisibleEvent | null;
  responseExpectation: 'none' | 'requested' | 'duty_required';
  currentAttractor: AttractorContext | null;
  mayAdvanceAttractor: boolean;
  allowedActions: readonly AllowedAction[];
  allowedEffects: readonly string[];
  continuityCreationIds: ContinuityCreationIds;
  constraints: readonly string[];
  playerInput?: string;
  repairOfRequestId: RequestId | null;
}
```

allowedActions 是本轮可提交的开放行动语义，不是玩家选项。每项行动应声明类型、表现形式、允许地点、是否完成当前必需动作、可建立的人物和后续交互义务。

主责人物和配角各有自己的 allowedEffects。不能把主责人物的权限复制给配角，也不能因为配角在场就共享知识。

缺席人物若要进入现场，必须由合法行动明确建立，并携带完整人物状态。建立、入场、本人发言和相关状态变化应在同一份提案中完成。

## 6. 世界响应和对白节拍

### 6.1 互斥结果槽

供应商私有响应只能选择一个结果槽：

```ts
type WorldResolution =
  | {
      sceneResponse: {
        status: OutcomeStatus;
        screenplay: Beat[];
      };
    }
  | {
      worldActionResult: {
        status: OutcomeStatus;
        before: Beat[];
        result: Beat[];
      };
    }
  | {
      playerActionResult: {
        status: OutcomeStatus;
        result: Beat[];
      };
    };

type OutcomeStatus =
  'success' | 'partial' | 'failed' | 'refused' | 'blocked' | 'needs_clarification';
```

sceneResponse 用于人物回应和现场处理；worldActionResult 用于主责 NPC 执行世界行动；playerActionResult 用于玩家“做”的行动结果。

playerActionResult 的第一拍必须是行动结果旁白，人物台词只能出现在之后。模型不返回独立 phase、完成标签或吸引子 ID；网关根据结果槽生成公开阶段。

### 6.2 节拍结构

```ts
type Beat =
  | {
      stageDirection: {
        depictedCharacterIds: readonly string[];
        text: string;
      };
    }
  | {
      characterDialogue: {
        speakerId: CharacterId;
        addressedCharacterIds: readonly string[];
        delivery?: string;
        text: string;
      };
    }
  | {
      ambientVoice: {
        sourceLabel: string;
        text: string;
      };
    };
```

characterDialogue.text 只写角色真正说出口的话，不写说话人标签、引号、括号动作或旁白。旁白不能藏完整台词。speakerId 必须属于本轮批准的人物。

### 6.3 连续性更新

AI 可以提出 belief、knowledge、intention、commitment、matter、relationship attitude、evidence 和 emotionalState 更新。

承诺必须由对应人物在对白中明确说出。听见、考虑、请求、礼貌回应和他人决定不能写成承诺。人物关系证据必须来自该人物亲自观察到的事件，不能直接等同于职责完成或历史推进。

## 7. 本地验证和原子提交

领域层必须拒绝：

- requestId、basedOnRevision 或章节 ID 不匹配；
- 未批准人物发言；
- 缺少必需回应者；
- 缺席人物行动或发言；
- 请求外的行动、地点或效果；
- 未授权的人物连续性更新；
- 没有合法来源的知识或事实；
- 读者可见内容泄漏为角色已知事实；
- 错误吸引子、断裂前置或非法历史推进；
- AI 直接提交指标、胜负、存档或最终结算；
- 声明等待玩家后仍继续写动作、他人台词或结果；
- 同时填写多个互斥结果槽。

本地不使用中文关键词、句长、标点或文本相似度判断玩家行为是否合理。合理性和人物反应由 AI 表演，权限和世界不变量由本地验证。

世界提交必须原子完成：

```ts
async function commitEvolution(request, response) {
  return enqueue(async () => {
    try {
      const current = state();
      let next = applyCampaignWorldProposal(current, request, response);
      next = applyCampaignPlayerResponseExpectation(current, next, response);
      next = adapter(current.actId).advanceAfterSceneAction(next);
      next = resetCampaignPlayerWaitForSceneChange(current, next);
      await persist(next);
      return snapshot();
    } catch (error) {
      await persist(pauseWorld(state(), 'invalid_proposal'));
      throw error;
    }
  });
}
```

事件、公开节拍、人物连续性、地点、互动义务和吸引子效果全部通过后才写盘和发布视图。不能出现“画面显示成功但状态没有成功”的部分提交。

历史推进由本地确定性派生：

```ts
function canSatisfyAttractor(
  state: WorldState,
  actionTag: string,
  resolution: WorldResolution,
): boolean {
  const hook = currentHook(state);
  return (
    hook !== null &&
    resolution.kind === 'world_action_result' &&
    resolution.status === 'success' &&
    hook.allowedActionTags.includes(actionTag)
  );
}
```

讨论、打算、复述、失败、拒绝、受阻或需要澄清不能满足历史节点。

## 8. 证据、指标和职责

玩家行动完成现场响应后，才请求独立质性证据评估。证据评估不能在行动尚未执行时提前进行。

```ts
interface CampaignMetricEvidence {
  evidenceId: string;
  metricId: 'insight' | 'execution' | 'coordination' | 'integrity';
  actId: ActId;
  sourceEventId: DomainEventId;
  delta: -8 | -5 | -3 | 3 | 5 | 8;
  reason: string;
  resultingValue: number;
}
```

四项指标相互独立，不计算总分，也不从一项指标派生另一项。军情、物资、路线、承诺和 NPC 信任继续作为独立状态保存。

- 观察、分析、核验：洞察；
- 亲手执行、操作质量：身手；
- 组织配合、交接和协同：协同；
- 守诺、如实报告、承担代价和补救：信义。

AI 只返回质性判断和理由。本地验证观察者、来源事件、职责、权限和重复提交，再把有效证据映射为固定幅度。

## 9. 世界自治与沉默

活动现场使用本地固定调度间隔 25_000ms。供应商不能改变调度时间：

```ts
async function tick(elapsedMs: number, requestId: string) {
  const advanced = advanceCampaignWorldClock(state(), elapsedMs);
  const next =
    elapsedMs >= CAMPAIGN_AUTONOMOUS_DELAY_MS ? recordCampaignPlayerInactivity(advanced) : advanced;
  await persistIfChanged(next);
  return buildWorldRequestIfDue(next, requestId);
}
```

沉默是公开事实，但不能解释为同意、拒绝、承诺、失职、指标变化或玩家证据。

- 第一次连续不活动：NPC 可以疑惑、催促一次或采取不替玩家作主的行动；
- 第二次连续不活动：有权限的 NPC 可以接管当前必需动作并产生新结果；
- 接管不产生玩家行动证据，不把功劳归给玩家；
- 接管后必须形成新的停止点，不能无限催促；
- 玩家输入可以抢占尚未提交的自动请求；已写盘结果不回滚；
- 暂停、页面不可见、离开剧情页或 AI 在途时不补算离线时间。

## 10. AI 网关和错误处理

网关负责供应商适配、JSON 解析、契约校验和最多一次结构修复：

```ts
async function evolveWorld(config, request, signal) {
  const messages = worldMessages(request);
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
  try {
    return validateWorldResponse(request, content);
  } catch (error) {
    captureContractFailure(request.requestId, content, error);
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: worldRepairInstruction(request, content),
        },
      ],
      signal,
    );
    return validateWorldResponse(request, repaired);
  }
}
```

结构修复只能处理格式、字段、权限和一致性问题，不能把供应商网络失败重新送入剧情修复。

玩家可见错误只使用有限类别：

- provider_timeout；
- provider_rate_limited；
- provider_access_denied；
- provider_unavailable；
- invalid_provider_response。

开发日志可用 requestId 关联请求，但正式环境不得记录密钥、提示词、玩家原话、完整存档或上游响应。AI 失败、超时或连续修复失败时，运行时保留最后有效状态并暂停，提供重试入口。

## 11. 存档、并发和恢复

存档只保存可序列化领域状态，不保存 DOM、Canvas、计时器、网络连接或渲染对象。campaign 至少保存指标、指标证据、玩家知识、行动证据、行动结果、小游戏运行记录、待玩家回应、已完成机会、幕记、传记和完成状态。

运行时所有写操作通过单写入者队列串行执行：

```ts
private queue: Promise<void> = Promise.resolve();

private enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = this.queue.then(operation, operation);
  this.queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
```

每个请求携带 worldRevision。提交时必须与当前状态匹配；暂停会使在途请求失效，迟到响应不能覆盖新状态。

读档时可以执行确定性的状态规范化，例如恢复中断小游戏、修正旧式人物在场状态或整理遗留进度，但不能借此创造尚未发生的剧情事件。

## 12. UI 投影边界

CampaignWorldRuntimeView 是剧情页面唯一输入。UI 只显示：

- 当前地点和此刻所见；
- 连续现场记录；
- 在场人物的公开身份和质性态度；
- 当前职责和公开未决事项；
- 最近行动反馈；
- 四项指标及已确认依据；
- 说 / 做输入；
- 等待、暂停、失败和重试状态。

UI 不读取或展示 NPC 私有知识、内部信任、秘密信念、幕内固定目标、隐藏路线、正确答案、吸引子压力、AI 提示词、供应商响应和未验证提案。

UI 不根据幕号、中文关键词、图片文件名或人物存储顺序推断剧情语义。改变显示语义必须先修改运行时投影类型和契约测试。

## 13. 小游戏边界

小游戏作为独立模块，通过版本化端口接入：

```ts
interface MiniGamePort {
  launch(request: MiniGameLaunchRequest): Promise<void>;
  stop(runId: string): Promise<void>;
}
```

小游戏只返回标准化结果。主工程保存运行记录，领域规则根据结果确定性修正指标和局部事实。小游戏不读取主游戏 DOM、Canvas、localStorage 或领域状态，也不调用人物、世界、证据或幕记 AI。

小游戏异常只记录为 technical_failed 并提供重试，不能伪造剧情结果。没有正式构建 URL 时，生产入口关闭。

## 14. 开发和测试要求

实现新人物或新现场时：

1. 在章节内容中声明人物、地点、职责、钩子、吸引子和合法行动；
2. 为人物建立可存档的知识、意图、承诺、关系和记忆；
3. 在公共契约中增加稳定 ID 和解析规则；
4. 先写非法响应、越权、缺席人物、过期修订和原子提交测试；
5. 实现请求构造和领域提交；
6. 实现网关提示和结构校验；
7. 增加 AI 失败、超时、修复失败和读档恢复测试；
8. 最后用真实 AI 和人工试玩检查口吻、信息增量、节奏和参与感。

最小回归应覆盖：

- player_utterance 与 player_action 不互相误判；
- 直接问题获得实质回答；
- 显式行动先显示行动结果，再显示 NPC 反应；
- 多人现场不共享私有知识；
- 缺席人物不能无授权发言；
- 必须回应的人物不会被漏掉；
- 非法提案不会部分写入；
- AI 不能直接改指标、胜负和历史节点；
- 玩家沉默不会生成玩家功劳或承诺；
- 自动推进失败后可以重试；
- 读档可以继续最后有效现场。

自动测试证明契约、状态、存档和错误路径；人物是否自然、对白是否有魅力、玩家是否愿意继续，必须由真实 AI 和人工试玩验收。

## 15. 实现检查清单

- [ ] NPC 关键状态不只存在于提示词中；
- [ ] 事件、人物、地点和钩子使用稳定 ID；
- [ ] 输入类型由玩家选择的说 / 做确定；
- [ ] 仲裁器不生成剧情结果；
- [ ] 世界请求包含人物私有上下文和逐人权限；
- [ ] 响应只选择一个结果槽；
- [ ] AI 不返回指标、胜负、完成标签或吸引子 ID；
- [ ] 玩家行动结果和人物反应顺序正确；
- [ ] 所有必需回应者都具名发言；
- [ ] 缺席人物只有合法建立后才能发言；
- [ ] 事件、人物状态和历史效果原子提交；
- [ ] 过期响应和非法提案不会覆盖当前状态；
- [ ] 失败时保留最后有效状态并提供恢复入口；
- [ ] 自动演进有明确停止点；
- [ ] 证据评估发生在行动接受之后；
- [ ] 玩家没有做的事不会获得玩家证据；
- [ ] UI 只使用运行时投影；
- [ ] 相关契约、领域、运行时和错误测试已补齐。

本设计的最终落点是：AI 负责让人物像人物，领域规则负责让世界像一个可以信任的世界。两者通过稳定状态、明确权限、结构化提案和原子提交连接起来，才能同时获得自然对话、连续剧情、玩家自由和可重复验证。

## 16. 每次 AI 调用实际发送什么

本项目不是每次都发送一段笼统的“请继续剧情”。当前 AI 网关向供应商发送 Chat Completions 风格的 messages 数组，通常包含一条 system 消息和一条 user 消息。system 消息规定模型身份、硬边界、输出 JSON 形状和本轮节奏；user 消息是由当前 WorldState 投影出的结构化请求。

完整提示词的代码真值位于：

- apps/ai-gateway/src/deepseek-provider.ts：开场、世界演化和场景仲裁；
- apps/ai-gateway/src/deepseek-auxiliary-operations.ts：行动证据评估和幕记/小传；
- apps/ai-gateway/src/world-repair-instruction.ts：结构修复。

下面的 system 内容是当前代码中的关键原文摘录，字段名和规则保持原样；完整长提示词应直接从上述文件读取，不要在另一份文档中复制维护。

### 16.1 场景仲裁调用

调用时机：玩家输入已经保存为事件之后，人物 AI 生成对白之前。

system 消息的实际核心内容是：

```text
你是历史现场的节拍仲裁器，不生成对白、动作或剧情结果。
triggerEvent.kind 是玩家已经明确选择的表达方式：
player_utterance 表示对当前所有在场人物公开说出；
player_action 表示与眼前环境互动。
输入方式是权威边界，不得从表面措辞推翻玩家选择。
请判断 speechAct、responseNeed、sceneContinuation、continuationEventId、silenceReason 和 turns。
只能从 candidates 选择 0 至 2 人，最多一个 primary 和一个 interjector。
明确问题通常必须获得直接回答。
只返回 JSON，不生成对白、动作或剧情结果。
```

user 消息是完整的仲裁请求。例如第一幕亲卫公开询问阵中变化时，实际语义等价于：

```json
{
  "contractVersion": 3,
  "requestId": "request.arbitration.act1.example.1",
  "worldRevision": 7,
  "triggerEvent": {
    "eventId": "event.player.act1.observe-question.1",
    "actorId": "player",
    "kind": "player_utterance",
    "text": "这阵中兵马为什么换位？"
  },
  "visibleEvents": [
    {
      "eventId": "event.act1.formation-visible.1",
      "actorId": "world",
      "text": "曹仁阵中轻兵与小旗轮换了位置；中军大旗、粮车重辙与两处营门没有移动。"
    }
  ],
  "candidates": [
    {
      "actorId": "character.zhaoyun",
      "publicRole": "刘备部将",
      "present": true,
      "reactionTraits": ["重视军情", "直接判断"]
    },
    {
      "actorId": "character.liu-bei",
      "publicRole": "刘备",
      "present": true,
      "reactionTraits": ["审慎", "重视部属判断"]
    }
  ],
  "recentInterlocutor": null,
  "sceneLead": "character.zhaoyun"
}
```

合法返回例如：

```json
{
  "speechAct": "question",
  "responseNeed": "required",
  "sceneContinuation": "hold",
  "continuationEventId": null,
  "silenceReason": null,
  "turns": [
    {
      "actorId": "character.zhaoyun",
      "role": "primary",
      "reason": "expertise"
    }
  ]
}
```

仲裁器没有回答问题，也没有推进剧情。它只决定下一次人物请求交给谁，以及回答后是否停住。

### 16.2 世界演化调用

调用时机：仲裁结果已经通过领域校验，并且 runtime 轮到赵云生成本轮微场景时。

system 消息的实际核心内容是：

```text
你是一个有明确停止点的历史现场提案器，不是决定游戏规则的上帝叙事者。
actor 是本场行动主责人物；supportingActors 是本地批准的配角。
每个人物必须服从自己的知识、信念、意图、承诺、未决事项和共同 visibleEvents。
player_utterance 是亲卫已经说出口的话；player_action 是亲卫正在与眼前环境互动。
actionTag 必须从 allowedActions 选择。
只能选择一个 scene 结果槽：sceneResponse、worldActionResult 或 playerActionResult。
不返回完成标签、吸引子 ID、指标、胜负或存档修改。
一轮只承担一个主要现场功能，并在自然停止点结束。
直接问题应直接回答；现有依据不能回答的部分仍保持未知。
只返回规定的 JSON 字段。
```

user 消息不是一段拼接好的剧情，而是由 worldUserPayload 生成的对象。针对上面的真实第一幕现场，其关键部分如下：

```json
{
  "worldRevision": 7,
  "turnMode": "npc_reply",
  "turnInstruction": "本轮直接回答 replyToEvent 中的公开问题或请求，不把它归给玩家，也不越过回答另推下一场。一轮只承担一个主要现场功能，并在自然停止点结束。",
  "sceneContinuation": "hold",
  "playerRole": "刘备帐下没有留名的亲卫",
  "actor": {
    "characterId": "character.zhaoyun",
    "locationId": "location.act1.xinye-camp",
    "present": true,
    "knowledge": [],
    "beliefs": [],
    "intentions": [],
    "commitments": [],
    "unresolvedMatters": [],
    "emotionalState": "保持警戒"
  },
  "requiredSceneSpeakerIds": ["character.zhaoyun"],
  "presentCharacters": [
    { "characterId": "character.zhaoyun", "publicName": "赵云" },
    { "characterId": "character.liu-bei", "publicName": "刘备" },
    { "characterId": "player", "publicName": "亲卫" }
  ],
  "visibleEvents": [
    {
      "eventId": "event.act1.formation-visible.1",
      "actorId": "world",
      "kind": "world_observation",
      "text": "曹仁阵中轻兵与小旗轮换了位置；中军大旗、粮车重辙与两处营门没有移动。"
    },
    {
      "eventId": "event.player.act1.observe-question.1",
      "actorId": "player",
      "kind": "player_utterance",
      "text": "这阵中兵马为什么换位？"
    }
  ],
  "replyToEvent": "event.player.act1.observe-question.1",
  "responseExpectation": "required",
  "currentAttractor": {
    "attractorId": "attractor.act1.zhaoyun-breaks-formation",
    "status": "pending",
    "mayAdvanceAttractor": false
  },
  "allowedActions": [
    {
      "actionTag": "act1.answer-formation-question",
      "kind": "speak",
      "presentation": "dialogue",
      "completion": "open",
      "description": "回答亲卫关于阵中局部换位的问题",
      "allowedLocationIds": ["location.act1.xinye-camp"]
    }
  ],
  "allowedEffects": [],
  "constraints": [
    "只能使用已经看见的局部换位、未移动的大旗、粮车和营门。",
    "可以使用赵云的军务通识解释可能原因，但不能把推断写成新的现场事实。",
    "不得把赵云的破阵主功转给亲卫。"
  ]
}
```

基于这个请求，AI 可以返回：

```json
{
  "actionTag": "act1.answer-formation-question",
  "scene": {
    "sceneResponse": {
      "status": "success",
      "screenplay": [
        {
          "characterDialogue": {
            "speakerId": "character.zhaoyun",
            "addressedCharacterIds": ["player"],
            "text": "换位的是轻兵与旗号。中军大旗、粮车和营门都未动，眼下只能说阵前在调节遮护，不能断定主力已经转移。"
          }
        },
        {
          "stageDirection": {
            "depictedCharacterIds": ["character.zhaoyun"],
            "text": "赵云仍盯着旗号与辎重之间的距离。"
          }
        }
      ]
    }
  },
  "responseRequiredFromCharacterIds": [],
  "playerResponseExpectation": "none",
  "evidence": [],
  "beliefUpdates": [],
  "knowledgeUpdates": [],
  "intentionUpdates": [],
  "commitmentUpdates": [],
  "matterUpdates": [],
  "supportingActorUpdates": [],
  "relationshipAttitudeUpdate": null,
  "emotionalState": "保持警戒",
  "destinationLocationId": null,
  "timeAdvanceMs": 0
}
```

这里 AI 做了两件事：用赵云的专业通识解释已见现象，并把“不能断定主力转移”保留为不确定性。它没有新增事实，也没有推进赵云破阵吸引子。

### 16.3 玩家选择“做”时的真实差异

如果玩家改为选择“做”，输入：

```text
我绕到粮车后面检查车辙。
```

仲裁 system 提示中的硬要求会变成：

```text
triggerEvent.kind=player_action 时 speechAct 必须是 action，不能返回沉默，并且至少选择一名 primary 来承载可见行动结果。
```

世界演化 system 提示由 worldTurnInstruction 动态增加：

```text
本轮不是回答一句话，而是呈现 replyToEvent 中亲卫已经选择的行动。
先用 action_result 旁白写出动作开始后当前世界确实支持的可感知结果、受阻原因或能完成的部分；人物若有反应，只能放在结果之后。
不得先反问亲卫在做什么，不得把行动改写成台词。
一轮只承担一个主要现场功能，并在自然停止点结束。
```

合法响应必须使用 playerActionResult：

```json
{
  "actionTag": "act1.player-check-cart-tracks",
  "scene": {
    "playerActionResult": {
      "status": "success",
      "result": [
        {
          "stageDirection": {
            "depictedCharacterIds": ["player"],
            "text": "你绕到粮车后查看车辙，旧辙仍朝营门方向，没有看到新鲜转向痕迹。"
          }
        },
        {
          "characterDialogue": {
            "speakerId": "character.zhaoyun",
            "addressedCharacterIds": ["player"],
            "text": "记下这点。轻兵虽动，辎重还没有跟上。"
          }
        }
      ]
    }
  },
  "responseRequiredFromCharacterIds": [],
  "playerResponseExpectation": "none",
  "evidence": [],
  "beliefUpdates": [],
  "knowledgeUpdates": [],
  "intentionUpdates": [],
  "commitmentUpdates": [],
  "matterUpdates": [],
  "supportingActorUpdates": [],
  "relationshipAttitudeUpdate": null,
  "emotionalState": "保持警戒",
  "destinationLocationId": null,
  "timeAdvanceMs": 0
}
```

领域层接受后，只保存“亲卫检查车辙并得到可见结果”这一事实。是否形成洞察职责证据，要等互动结束后再调用证据评估器，不能因为 AI 写了 success 就自动加分。

### 16.4 行动证据评估调用

调用时机：playerActionResult 已经通过领域校验并写入事件之后。

system 消息的实际核心内容是：

```text
你是行动证据的质性评估器，不是路线设计器、结算器或历史裁决者。
本次唯一评估对象是 subjectEventIds 组成的当前互动。
只能依据 visibleSources 中的事件原文、结构化互动关系、objective 与 dutyBoundary。
最多返回一个 claim。
player_action 必须引用 playerEventId 和至少一个 interactionResultEventIds。
证据不足时 claims 返回空数组。
不得输出指标 ID、指标数值、数值变化、胜负、历史节点状态或存档修改。
只返回 claims、noClaimReason、noClaimOutcome、personalCost。
```

本例的 user 消息会把玩家事件、行动结果事件和职责边界放在一起：

```json
{
  "contractVersion": 2,
  "requestId": "request.evidence.act1.example.1",
  "worldRevision": 9,
  "interactionId": "interaction.act1.formation.1",
  "actId": "act1",
  "sceneId": "scene.act1.formation-observation",
  "playerInputKind": "player_action",
  "playerEventId": "event.player.act1.check-cart.1",
  "subjectEventIds": ["event.player.act1.check-cart.1"],
  "interactionResultEventIds": ["event.act1.cart-tracks-result.1"],
  "dutyIds": ["duty.act1.observe-formation"],
  "visibleSourceEventIds": ["event.player.act1.check-cart.1", "event.act1.cart-tracks-result.1"],
  "visibleSources": [
    {
      "eventId": "event.player.act1.check-cart.1",
      "actorId": "player",
      "role": "player_action",
      "text": "亲卫绕到粮车后检查车辙。"
    },
    {
      "eventId": "event.act1.cart-tracks-result.1",
      "actorId": "world",
      "role": "interaction_result",
      "text": "旧辙仍朝营门方向，没有看到新鲜转向痕迹。"
    }
  ],
  "objective": "核验阵中局部换位是否牵动粮车路线",
  "dutyBoundary": "亲卫可以观察、报告依据，不得夺取赵云的破阵主功",
  "repairOfRequestId": null
}
```

一个可能的合法返回是：

```json
{
  "claims": [
    {
      "category": "observation",
      "level": "reliable",
      "dutyRelevance": "direct",
      "sourceEventIds": ["event.player.act1.check-cart.1", "event.act1.cart-tracks-result.1"],
      "rationale": "亲卫亲自核看粮车后的车辙，并把所见结果留作判断依据。",
      "remediationNeeded": false
    }
  ],
  "noClaimReason": null,
  "noClaimOutcome": null,
  "personalCost": null
}
```

证据评估器没有返回洞察加几分。game-domain 会检查来源和职责边界，再把这条证据确定性映射到洞察指标的允许变化范围。如果来源不匹配、玩家没有亲自行动或同一互动已经评估过，领域层拒绝或按幂等重放处理。

### 16.5 结构修复调用

如果模型返回了两个结果槽、漏了必需说话人或写入了未授权效果，网关会把原始 JSON 和有限的本地错误说明追加到同一轮 messages，再发送一次修复请求。修复提示大致由以下内容组成：

```text
上一个世界提案未通过本地契约校验：<安全化后的字段错误>。
请重新返回完整 JSON。
只能从本次请求的 allowedActions 选择 actionTag。
只能填写一个 scene 结果槽。
requiredSceneSpeakerIds 中的每个人必须通过自己的 characterDialogue 具名开口。
清空所有未授权的连续性效果。
不得返回指标、胜负、完成标签或吸引子 ID。
```

修复不是第二次剧情创作，也不是让 AI 重新判断玩家意图。修复成功后仍要经过同一套网关解析和领域原子校验；修复失败则暂停世界。

### 16.6 开场和幕记调用

每幕首次打开且没有已接受现场事件时，调用世界演化请求生成开场微场景，使用与普通 world evolution 相同的 system prompt，只是 turnMode、当前钩子和 turnInstruction 指向开场。成功开场后重载不会再次调用。

一幕结算后，幕记调用使用另一套提示词：

```text
你只把已冻结事实写成第三人称简洁史传体，不执行任何游戏状态效果。
只能使用 facts 中提供的 sourceId。
不得补造姓名、性别、出身、功劳或关系。
不得把谋士与名将的战略、破阵、诱敌、伏击或公开胜果转给亲卫。
输出 paragraphs 数组；每段只有 text 和 citedSourceIds。
```

幕记 user 消息只包含已经冻结的事实和来源，不包含未经验证的 AI 原始台词。这样叙事总结不会反向修改世界，也不会把模型的修辞当成新的游戏事实。

### 16.7 开发者如何查看一次真实请求

开发时应以 requestId 为入口，同时查看：

1. runtime 构造的结构化请求；
2. ai-gateway 生成的 system / user messages；
3. 供应商返回的原始 JSON；
4. 网关规范化后的响应；
5. domain 提交前后的 WorldState revision；
6. 最终 CampaignWorldRuntimeView。

正式日志不保存提示词、玩家原话和完整模型响应。需要调试模型格式时，只能在本机敏感失败日志中通过 requestId 对照，并在分享前去除玩家文本、密钥和隐私数据。

## 附录 A：AI 调用协议与提示词结构索引

本节先说明一次 AI 调用发送什么，后面的第 17 节再用完整案例把这些调用串起来。当前项目有五类主要调用：

1. 场景仲裁：确定谁回应、是否必须回应、回应后停在哪里；
2. 世界演化：由具体 NPC 生成对白、行动和人物连续性提案；
3. 行动证据评估：在玩家行动已经接受后，评估是否形成职责证据；
4. 结构修复：只修复 JSON、字段和契约问题，不重新创作剧情；
5. 开场、幕记和小传：分别生成开场现场或基于已冻结事实的叙事文本。

每类调用都由两部分组成：

- system：规定模型角色、当前调用的职责、不可越过的边界和 JSON 输出要求；
- user：由当前 WorldState 生成的结构化请求，包括世界修订、人物状态、事件、权限、职责和当前钩子。

完整 system 提示词保留在第 18 节“提示词详录附录”，代码真值位于 apps/ai-gateway/src/deepseek-provider.ts 和 apps/ai-gateway/src/deepseek-auxiliary-operations.ts。第 17 节随后用第一幕的真实现场说明这些请求如何连续发生。

## 17. 完整案例：第一幕询问“兵马为什么换位”

下面用一个完整现场说明各模块如何协作。假设第一幕中，亲卫已经看到曹仁阵中轻兵与小旗换了位置，同时观察到中军大旗、粮车重辙和两处营门没有移动。玩家选择“说”，输入：

```text
这阵中兵马为什么换位？
```

这个例子只说明流程。AI 最终生成的具体措辞仍可能变化，但可提交的状态效果必须受到同样的契约和领域规则约束。

### 16.1 前置状态

章节内容适配器提供第一幕的地点、在场人物、职责和可见事实。初始状态中相关事实可能类似于：

```ts
facts: {
  'fact.act1.light-troops-shifted': true,
  'fact.act1.small-flags-shifted': true,
  'fact.act1.central-banner-still': true,
  'fact.act1.heavy-cart-tracks-still': true,
  'fact.act1.main-gates-still': true,
}
```

当前在场人物例如包括刘备、赵云和亲卫。此时某个第一幕观察职责或现场钩子仍处于未完成状态，但它不会以“正确答案”形式直接展示给玩家。

### 16.2 Web 层保存玩家输入

剧情页面把玩家选择的“说”转换为结构化输入类型。页面不分析句子，也不判断玩家是不是在提问：

```ts
await runtime.submitPlayerInput(commandId, '这阵中兵马为什么换位？', requestId, 'player_utterance');
```

运行时先调用 game-domain 的 recordCampaignPlayerInput，把原话写成一个只追加的 player_utterance 事件，再持久化。此时不会改变指标、事实或历史节点。

### 16.3 场景仲裁器选择回应者

运行时根据新的世界修订生成仲裁请求。仲裁器看到公开现场、玩家原话、在场人物的公开身份和回应倾向，但看不到赵云或刘备的私有秘密。

一个合法的仲裁结果可以是：

```json
{
  "contractVersion": 3,
  "requestId": "request.arbitration.act1.example.1",WOJ
  "basedOnRevision": 7,
  "speechAct": "question",
  "responseNeed": "required",
  "sceneContinuation": "hold",
  "continuationEventId": null,
  "silenceReason": null,
  "turns": [
    {
      "actorId": "character.zhaoyun",
      "role": "primary",
      "reason": "expertise"
    }
  ]
}
```

这里的关键不是“选中了赵云”本身，而是仲裁器确认了三件事：这是一个问题，现场需要直接回答，回答后应停下来让玩家继续判断。仲裁器不生成赵云的台词，也不宣称玩家已经发现了某个秘密。

game-domain 校验仲裁结果后，把本轮交互写入 activeInteraction，并记录赵云是必需回应者。若响应者不在场、turns 超过两人或引用不存在的人物，仲裁提交失败，世界暂停，不进入下一步。

### 16.4 runtime 构造赵云的人物请求

game-runtime 根据 activeInteraction 找到下一名人物，调用章节适配器和请求构造器，生成 AiWorldEvolutionRequest v14。请求中包含：

- 赵云当前所在地点、能力、性格和职责；
- 赵云已经知道的事件和记忆；
- 赵云不知道的事实不会进入 visibleEvents；
- 当前在场人物和各自独立的上下文；
- 玩家刚刚公开说出的事件；
- 当前允许的对白行动；
- 当前人物可以提出的连续性效果；
- 当前吸引子和能否推进它的权限；
- 世界修订号 7。

请求不会把第一幕的正确答案直接交给 AI，也不会把原著后续的战果写入赵云知识。

### 16.5 AI 生成现场回应

AI 可以提出一段符合赵云知识和专业能力的解释。例如，它可以说明：眼前看到的只是轻兵和旗号的局部调动，中军大旗、粮车和营门没有移动，因此不能仅凭换位断定主力已经转移；如果要进一步确认，应继续观察旗号、辎重和营门之间的配合。

对应的结构化响应可以是：

```json
{
  "actionTag": "act1.observe_array_alignment",
  "scene": {
    "sceneResponse": {
      "status": "success",
      "screenplay": [
        {
          "characterDialogue": {
            "speakerId": "character.zhaoyun",
            "addressedCharacterIds": ["player"],
            "text": "换位的是轻兵与旗号。中军大旗、粮车和营门都未动，眼下只能说阵前在调节遮护，不能断定主力已经转移。"
          }
        },
        {
          "stageDirection": {
            "depictedCharacterIds": ["character.zhaoyun", "player"],
            "text": "赵云没有移开视线，仍盯着旗号与辎重之间的距离。"
          }
        }
      ]
    }
  },
  "responseRequiredFromCharacterIds": [],
  "playerResponseExpectation": "none",
  "evidence": [],
  "beliefUpdates": [],
  "knowledgeUpdates": [],
  "intentionUpdates": [],
  "commitmentUpdates": [],
  "matterUpdates": [],
  "supportingActorUpdates": [],
  "relationshipAttitudeUpdate": null,
  "emotionalState": "保持警戒",
  "destinationLocationId": null,
  "timeAdvanceMs": 0
}
```

这里选择 sceneResponse，而不是 worldActionResult，因为赵云主要是在回答问题，没有执行一项已经授权的世界行动，也没有直接满足历史吸引子。AI 的解释可以有变化，但不能把“主力已经转移”写成已确认事实，除非事件和权限允许这样做。

### 16.6 网关和契约层检查

ai-gateway 先检查 JSON 是否符合 v14，再检查结果槽是否唯一、台词说话人是否得到批准、字段是否完整。以下响应都应被拒绝：

- 同时填写 sceneResponse 和 worldActionResult；
- 让刘备代替赵云回答，但刘备不在仲裁 turns 中；
- 写入“曹仁已经决定撤军”这样的无来源事实；
- 返回 completedActionTag 或 progressionAttractorId；
- 直接返回 insight +8；
- 在 sceneResponse 后声明玩家已经完成观察职责。

如果只是 JSON 结构或字段问题，网关最多发起一次结构修复；如果供应商超时或网络失败，不把错误当成剧情内容错误修复。两次校验仍失败，运行时暂停并保留 revision 7 的最后有效状态。

### 16.7 game-domain 原子提交

领域层使用 requestId 和 basedOnRevision 检查请求是否仍针对当前状态，然后验证 actionTag、说话人、知识来源和人物更新权限。

本例通过后，提交结果大致包括：

1. 新增赵云对白和现场旁白事件；
2. 把该事件加入亲卫和赵云可见的记忆范围；
3. 保持指标、事实和历史吸引子不变；
4. 保持 playerResponseExpectation 为 none；
5. 更新赵云的 nextDecisionAtMs；
6. 更新世界 revision 并写入 Save v8。

此处“玩家获得了一个新的观察依据”不等于“玩家已经完成职责”。如果没有足够的亲手核验或职责行动，领域层不会生成指标证据。

### 16.8 UI 投影和玩家所见

提交成功后，runtime 生成 CampaignWorldRuntimeView。UI 只得到已经确认的内容：

- 左页追加玩家的问题和赵云的回答；
- 右页显示当前仍可观察的阵中变化；
- 当前职责和公开未决事项继续保留；
- 输入框恢复可用；
- 不显示赵云的内部信任、私有推断或吸引子压力。

玩家下一步可以继续选择“说”，请求赵云解释更多；也可以选择“做”，例如检查旗号和粮车之间的距离。第二种输入会进入另一条 player_action 流程，必须先显示行动结果，再显示人物反应。

### 16.9 如果玩家选择“做”：同一案例的分支

假设玩家随后选择“做”，输入：

```text
我绕到粮车后面检查车辙。
```

流程变化如下：

1. Web 层记录 player_action，而不是 player_utterance；
2. 仲裁器必须识别 speechAct 为 action，并安排至少一名在场见证者；
3. 世界请求只能选择 player_action_result；
4. 第一拍必须是玩家行动的可见结果，例如“车辙仍朝营门方向，没有新鲜转向痕迹”；
5. 赵云的台词只能出现在行动结果之后；
6. 这个行动结果可以成为后续观察依据，但不能自动推进历史、增加指标或完成职责；
7. 行动被接受后，才可以请求独立证据评估，判断是否形成洞察证据。

如果 AI 说“亲卫成功识破了曹仁的计策”，但现场只支持检查车辙，领域层必须拒绝或规范化为较小的可见结果，不能让一句夸大的台词改写世界。

### 16.10 如果 AI 失败或玩家沉默

如果赵云的响应格式两次都不合法，页面显示可理解的 AI 暂停和重试入口，revision 7 的状态不变。重试时仍从最后有效状态构造请求，不重复写入玩家问题。

如果赵云回答后现场要求亲卫判断，而玩家 25 秒没有输入：

- 第一次不活动可以生成一次自然催促，但不产生玩家同意、承诺或职责证据；
- 第二次连续不活动时，有权限的 NPC 可以接管当前必需观察，但这项观察不算亲卫完成；
- 自动请求成功后形成新的可见停止点，玩家仍可继续介入。

这个例子说明，世界自治只是继续演出现场，不能替玩家补写行动。

### 16.11 案例中的模块职责对照

| 模块               | 本案例承担的工作                              | 不承担的工作                       |
| ------------------ | --------------------------------------------- | ---------------------------------- |
| game-web           | 收集说/做选择、展示连续现场、派发动作         | 不判断问题答案，不改指标           |
| game-runtime       | 串联请求、维护在途状态、串行写入和生成投影    | 不创作 NPC 台词                    |
| game-domain        | 保存事件、校验权限、提交状态、派生推进        | 不理解任意中文的真实意图           |
| chapter-content    | 声明第一幕人物、地点、事实、职责和合法行动    | 不写死玩家每句话的回应             |
| ai-gateway         | 组装提示、解析 JSON、结构修复和供应商错误分类 | 不决定历史结算                     |
| AI 模型            | 选择人物表达、生成现场和质性提案              | 不直接写数值、胜负、存档或历史节点 |
| save port          | 保存和读取 Save v8                            | 不解释剧情                         |
| evidence evaluator | 在行动已接受后评估质性证据                    | 不直接修改指标                     |

这个分工正是本项目的可复用模式：同一个玩家现场先经过输入类型边界，再经过人物视角和权限约束，最后由领域规则把 AI 的自然语言提案转换成可验证、可恢复、可存档的世界变化。
