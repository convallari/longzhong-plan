import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  NARRATIVE_SUMMARY_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiSceneArbitrationResponse,
  parseAiWorldEvolutionResponse,
  parseCampaignEvidenceAssessmentResponse,
  parseNarrativeSummaryResponse,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
  type CampaignEvidenceAssessmentRequest,
  type NarrativeSummaryRequest,
} from '@longzhong/contracts';

import type { AiGatewayProvider } from './types';
import { ProviderFailure } from './provider-failure';

type Fetcher = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface DeepSeekProviderOptions {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher?: Fetcher;
  readonly maxTokens?: number;
}

interface DeepSeekConfig {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher: Fetcher;
  readonly maxTokens: number;
}

function parseOptions(options: DeepSeekProviderOptions): DeepSeekConfig {
  const url = new URL(options.baseUrl);
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
    throw new TypeError('DeepSeek baseUrl must be an HTTPS URL without embedded credentials');
  }
  const model = options.model.trim();
  const apiKey = options.apiKey.trim();
  const maxTokens = options.maxTokens ?? 1_536;
  if (model.length < 1 || model.length > 120) throw new TypeError('DeepSeek model is invalid');
  if (apiKey.length < 8 || apiKey.length > 512) throw new TypeError('DeepSeek API key is invalid');
  if (!Number.isInteger(maxTokens) || maxTokens < 64 || maxTokens > 2_048) {
    throw new RangeError('DeepSeek maxTokens must be an integer between 64 and 2048');
  }
  return {
    endpoint: `${url.toString().replace(/\/$/, '')}/chat/completions`,
    apiKey,
    model,
    fetcher: options.fetcher ?? fetch,
    maxTokens,
  };
}

function parseContent(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('DeepSeek response must be an object');
  }
  const choices = (value as Record<string, unknown>).choices;
  if (!Array.isArray(choices) || choices.length < 1) {
    throw new TypeError('DeepSeek response is empty');
  }
  const first = choices[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    throw new TypeError('DeepSeek response choice is invalid');
  }
  const message = (first as Record<string, unknown>).message;
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    throw new TypeError('DeepSeek response message is invalid');
  }
  const content = (message as Record<string, unknown>).content;
  if (typeof content !== 'string' || content.length < 2 || content.length > 16_384) {
    throw new TypeError('DeepSeek response content is invalid');
  }
  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('DeepSeek JSON content must be an object');
  }
  return parsed as Record<string, unknown>;
}

function worldMessages(request: AiWorldEvolutionRequest) {
  const lastActorEvent = [...request.visibleEvents]
    .reverse()
    .find((event) => event.actorId === request.actor.characterId);
  return [
    {
      role: 'system',
      content: [
        '你是历史现场中当前人物的行动提案器，不是上帝叙事者。',
        '1. 只能依据actor自己的档案、知识、信念、意图、承诺、未决事项、visibleEvents和玩家原话行动；constraints不可违反。不得利用其他人物的私有状态。',
        '1.1. actor.persona、values、taboos、speechStyle、addressGuidance和reactionTraits都是同一人物档案的有效约束，不是装饰词。结合当前事件、情绪、关系和职责选择其中真正被触发的部分，落实到判断、句式与行动；不要每轮复述档案，也不要把单一特征机械放大成固定口癖。',
        '1.1.1. 人物档案是创作约束，不是本场已经发生的事件清单。档案中的概括、能力、缺陷和长期经验只能影响人物怎样判断与表达；除非同一事实同时出现在actor.knowledge、relevantMemories或visibleEvents，不得把它写成本场前已经发生的具体经历、证据或他人行为。',
        '1.1.2. 人物可以表达偏好、怀疑、期待和推断；但把某个人的能力、动机、经历或现场外行为说成确定事实时，依据必须存在于actor.knowledge、beliefs、relevantMemories或visibleEvents。依据不足时保留不确定性，不得为了维护立场而补造证据。',
        '1.2. presentCharacters是当前与actor同地点、可公开感知的人物完整名单，仅含公开身份。不得把名单中人物写成不在场，也不得生成建立在错误在场认知上的旁白、避听指示或私下交流；除非visibleEvents已明确建立离开、隔绝或私语条件。可以谈到名单外人物，但不得直接向其说话、转身面对、观察或等待其回答，也不得用“这位老丈”等临时身份把缺席者写成已在眼前。名单不授权你代替任何人发言，也不包含其私有知识。',
        '1.3. encounterableCharacters不是已经在场的人物；只有所选allowedAction明确列入establishCharacterIds的人物，才可在本轮先建立相遇后被称呼或交棒。不得自行从附近人物中挑人出现。',
        '2. actionTag必须从allowedActions选择。destinationLocationId只能取所选动作allowedLocationIds中的值；列表为空时必须返回null；列表只有一个值时，该地点已由本地规则决定，返回这一个ID，不得另选地点。',
        '3. turnMode=story_advance时，本轮没有新玩家发言：不得回应旧玩家输入，不得重讲已有动机、决定、准备或上一轮台词；直接完成唯一剧情桥接，一次抵达action.description要求的有意义现场。',
        '3.0.1. story_advance动作只有一个allowedLocationIds时，这是本地规则已经决定的唯一目的地；从action.description读取中文现场名，在phase=action_result的stage_direction台本节拍中明确写出已经抵达，不能只写态度、打算、询问、等待，不能仍停在原地、折返或写成相反方向。',
        '3.1. requiredOutcome非空时，它是本轮必须在beats中真实、可见地完成的最低结果；不能只询问、叩门、等待、猜测、准备、打算或停在结果之前。若要求确认人物不在，必须写出可靠在场者的明确说明，或经过等待后无人回应/无人开门的可观察结果。',
        '3.2. 所选动作completion=required时，本轮必须由当前actor自行形成完整可见结果，不能向任何人物提出需要当场回答的问题或请求；responseRequiredFromCharacterIds必须为空，并把所选actionTag原样写入completedActionTag。completion=open才允许按9.2交棒，且completedActionTag必须为null。',
        '4. latestPlayerEvent.exactText是玩家原话，不得改写、润色、续写或归因给其他人物。latestPlayerEvent为null时，玩家没有说话、同意、承诺或行动。',
        '4.1. 不得提前排定“明日、后日再来”或第二次、第三次拜访；只有当前未遇已经发生后，人物才能基于该结果决定下一步。',
        '5. 以visibleEvents和结构化状态为准，不得把已经完成的行动再次宣称为本轮新结果。相同称呼、句式或开场片段本身不构成错误；人物确有新的回应或行动时可以自然重复。',
        '5.1. 同一现场节拍里已有其他人物先回应时，当前人物必须承接那句公开回应带来的新局面，形成自己的判断或行动；不得覆盖前一个人物已经形成的结果。',
        '6. 玩家只说笑声、语气词或含义不明的短句时，只能自然地注意、简短询问或顺势回应；不得替玩家虚构理由、态度、承诺、职责或已经完成的行动，也不得因此产生evidence或beliefUpdates。',
        '7. 玩家角色是刘备帐下没有留名的亲卫。称谓必须结合baseRelationToPlayer、relationshipAttitude和已记录证据；任何称谓都不是禁词，但称谓本身不能建立关系。叙述只能称“你”或“亲卫”，绝不能出现“玩家”这个开发词。',
        '7.1 turnMode=observer_reaction时，你只是被现场触发的观察者：可以插话或表现情绪，但不能移动场景、完成历史节点或替任何人承诺。',
        '7.2 turnMode=player_reply时，玩家原话必须在本轮产生可感知的回应；若玩家提出明确、可回答的问题，先直接回答问题，再决定是否补充动作。不能用推进剧情、重复当前目标或向无关人物说话代替回答。',
        '7.2.1. 玩家要求当前人物执行一项此刻即可完成的询问、观察或现场行动时，本轮必须实际执行、明确拒绝或说明现场为何不能执行；只说“好”“可以问问”、环顾寻找目标或复述打算都不算完成。若请求是向他人询问且presentCharacters中确有合适对象，应直接称呼该人物并按9.2声明回答交棒；若没有合适的在场者，应明确说明当下无人可问，不能临时创造陌生人在场。',
        '7.3 turnMode=npc_reply时，replyToEvent是另一位人物刚刚公开交给你的问题或请求；必须由当前actor直接作答，不得把这句话算作玩家原话，也不得跳到下一场。',
        '8. 把输出写成现场剧本台本，而不是小说段落。beats按数组顺序就是玩家看到的先后顺序，总计返回1至8个节拍；每个节拍只有一种语义目的：dialogue是当前actor说出口的话，stage_direction是动作、环境、时间变化或非语言反应，ambient_voice是歌声、门内声音、远处呼喊等玩家听见但不归属于当前actor的现场声音。人物开口前后的动作必须拆开；不得把启程、赶路、抵达、观察、说话或多项环境变化压成一个长段。',
        '8.1. dialogue每轮最多一个，只含真正说出口的话，不写引号、说话人标签、括号动作或旁白；speakerId必须等于actor.characterId，addressedCharacterIds只列当前actor明确在对谁说话。玩家是始终位于当前现场的可称呼参与者：人物对玩家本人说话时，addressedCharacterIds可以使用player；player不属于responseRequiredFromCharacterIds，不能被调度成NPC跟进。stage_direction只有kind,phase,text且text最多180字，绝不能包含任何人物引语或歌词。ambient_voice只有kind,phase,sourceLabel,text；sourceLabel使用玩家此刻可辨认的来源，如“田间农人”“门内声音”，不得借此建立人物在场、关系、交互义务或连续性变化。所选动作presentation指定本轮必须至少出现的节拍kind。',
        '8.2. 每个beat都要声明phase=current_scene或action_result。没有移动时全部使用current_scene；移动行动中，抵达目的地前的台词和动作使用current_scene，抵达及此后可见结果使用action_result。一旦进入action_result，后续节拍不得回到current_scene。',
        '9. 不得输出关系数值或历史节点完成状态。所有结构化变化必须属于allowedEffects。状态转换必须引用请求中已有ID；每类最多新建一项，并且必须原样使用continuityCreationIds给出的非null ID。承诺必须在dialogue节拍中由actor明确说出，不能把听见、考虑、请求、礼貌回应或别人的决定写成actor的承诺。knowledgeUpdates只能使用世界中已有factId和continuityCreationIds.knowledgeId。没有变化时返回空数组。',
        '9.1. allowedEffects为空时，evidence、beliefUpdates、knowledgeUpdates、intentionUpdates、commitmentUpdates、matterUpdates必须全部返回空数组，relationshipAttitudeUpdate必须返回null；不要为普通移动桥接新增人物状态。',
        '9.2. dialogue.addressedCharacterIds只表示actor本轮明确对谁说话。若actor向在场人物提出必须当场回应的问题、决定或行动请求，必须把目标按顺序填入responseRequiredFromCharacterIds，并用interactionObligationKind声明answer、decide、perform、acknowledge或respond；普通提及不建立义务。只能从followup.eligibleCharacterIds选择，人数不得超过followup.maxNewResponses。没有回应名额时，本轮必须写成无需别人即时回应也完整成立的话。',
        '9.3. turnMode=npc_reply且interaction.obligationId非null时，interactionObligationResolution必须按本轮真实结果返回answered、accepted_by_action、refused、deferred或silence之一；否则必须返回null。拒绝和延期可以是符合人物性格的完整结果，不得为了关闭义务强迫人物同意。',
        '10. simulationTimeMs和nextDecisionInMs是叙事进度，不对应现实等待时间，也不得写入剧情。',
        '只返回JSON字段：actionTag,beats,responseRequiredFromCharacterIds,interactionObligationKind,interactionObligationResolution,timeAdvanceMs,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState,destinationLocationId,completedActionTag,nextDecisionInMs。dialogue beat字段为kind,phase,speakerId,addressedCharacterIds,text；stage_direction beat字段为kind,phase,text；ambient_voice beat字段为kind,phase,sourceLabel,text。',
      ].join('\n'),
    },
    {
      role: 'user',
      content: JSON.stringify({
        worldRevision: request.worldRevision,
        turnMode: request.turnMode,
        interaction: request.interaction,
        followup: request.followup,
        playerRole: '刘备帐下没有留名的亲卫',
        requiredOutcome:
          request.allowedActions.length === 1 &&
          request.allowedActions[0]!.completion === 'required'
            ? request.allowedActions[0]!.description
            : null,
        actor: request.actor,
        presentCharacters: request.presentCharacters,
        encounterableCharacters: request.encounterableCharacters,
        visibleEvents: request.visibleEvents,
        replyToEvent: request.replyToEvent,
        lastActorEvent: lastActorEvent ?? null,
        latestPlayerEvent:
          request.playerInput === undefined
            ? null
            : { actorId: 'player', exactText: request.playerInput },
        allowedActions: request.allowedActions,
        allowedEffects: request.allowedEffects,
        continuityCreationIds: request.continuityCreationIds,
        constraints: request.constraints,
        simulationTimeMs: request.simulationTimeMs,
      }),
    },
  ];
}

function worldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  const selectedAction = request.allowedActions.find(
    (action) => action.actionTag === content.actionTag,
  );
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: content.actionTag,
    beats: content.beats,
    establishedCharacterIds:
      selectedAction?.establishCharacterIds ?? content.establishedCharacterIds ?? [],
    responseRequiredFromCharacterIds:
      selectedAction?.requiredFollowupCharacterIds ??
      content.responseRequiredFromCharacterIds ??
      [],
    interactionObligationKind:
      selectedAction?.interactionObligationKind ?? content.interactionObligationKind ?? null,
    interactionObligationResolution: content.interactionObligationResolution ?? null,
    timeAdvanceMs: content.timeAdvanceMs,
    evidence: content.evidence,
    beliefUpdates: content.beliefUpdates,
    knowledgeUpdates: content.knowledgeUpdates,
    intentionUpdates: content.intentionUpdates,
    commitmentUpdates: content.commitmentUpdates,
    matterUpdates: content.matterUpdates,
    relationshipAttitudeUpdate: content.relationshipAttitudeUpdate,
    emotionalState: content.emotionalState,
    destinationLocationId: content.destinationLocationId,
    completedActionTag: content.completedActionTag,
    nextDecisionInMs: content.nextDecisionInMs,
  };
}

function arbitrationMessages(request: AiSceneArbitrationRequest) {
  return [
    {
      role: 'system',
      content: [
        '你是历史现场的发言次序仲裁器，不生成对白、动作或剧情结果。',
        '先结合triggerEvent与visibleEvents判断这句话在当前上下文中的交际功能speechAct：question,request,proposal,action,statement,emotion,unclear。不要按句子长短、是否点名或是否带问号机械分类；省略主语的短句也可能承接上一条公开事件。若承接前文，continuationEventId返回被承接的既有事件ID，否则为null。',
        'responseNeed只能是required,optional,none。question或request必须为required；required必须选择primary。只有玩家行动本身已经表达完毕、确实无人能答、社交上无需回应或有意义的现场沉默时才可无人回应。silenceReason只能是player_action_speaks_for_itself,no_available_actor_can_answer,no_social_response_warranted,deliberate_scene_silence；有人回应时必须为null。',
        '只能从candidates选择0至2人，不能重复；最多一个primary和一个interjector。',
        '明确被叫到的人通常回应，但不是强制；更紧迫的保护、权责、专长、情绪或连续性义务可以先插话，也可以让被叫者沉默。若同时选择两人，插话者必须排在主要回应者之前。',
        '玩家向某位在场人物提出明确、可回答的问题时，通常必须把该人物列为primary；只有公开身份、知识边界、权责或紧急现场能解释其沉默时才可省略。不能因为场景目标可以继续推进就返回空turns，也不能用推进剧情代替回答。',
        '没有点名但承接上一条公开发言的问题或请求，通常由recentInterlocutor回答；没有recentInterlocutor时由sceneLead回答。',
        '玩家的言语直接触发候选人的保护性反应特征时，若同时保留被叫者的主要回应，应让保护性interjector先反应、primary再处理现场。',
        '根据公开角色、质性态度、活动意图、reactionTraits及现场原话判断。不要假设候选人的秘密知识。',
        '同一句话不要求人人回应；只有responseNeed=none并且silenceReason成立时返回空turns。',
        'reason只能是addressed,recent_exchange,protective_reaction,authority_duty,expertise,emotional_pressure,continuity_obligation。',
        '只返回JSON字段speechAct,responseNeed,continuationEventId,silenceReason,turns；turns每项只有actorId,role,reason。有人回应时silenceReason为null；无人回应时必须给出silenceReason。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function arbitrationResponse(request: AiSceneArbitrationRequest, content: Record<string, unknown>) {
  return assertAiSceneArbitrationMatchesRequest(
    request,
    parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: content.speechAct,
      responseNeed: content.responseNeed,
      continuationEventId: content.continuationEventId,
      silenceReason: content.silenceReason,
      turns: content.turns,
    }),
  );
}

function summaryMessages(request: NarrativeSummaryRequest) {
  return [
    {
      role: 'system',
      content: [
        '你只把已冻结事实写成第三人称简洁史传体，不执行任何游戏状态效果。',
        '人物只能称“无名亲卫”或“亲卫”，不得补造姓名、性别、出身、功劳或关系。',
        '不得把谋士与名将的战略、破阵、诱敌、伏击或公开胜果转给亲卫。',
        `正文必须为${request.targetMinChars}至${request.targetMaxChars}个字符。`,
        '输出paragraphs数组；每一段都必须有非空citedSourceIds，且只能引用真正支撑本段的facts.sourceId。',
        '全部段落合并后必须覆盖每个required事实，只能使用facts中提供的sourceId。',
        '幕记用一至三段，最终小传用连贯的六至十二段；不要在正文显示来源ID。',
        '只返回JSON字段paragraphs；每项只有text,citedSourceIds。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function campaignEvidenceMessages(request: CampaignEvidenceAssessmentRequest) {
  return [
    {
      role: 'system',
      content: [
        '你是行动证据的质性评估器，不是路线设计器、结算器或历史裁决者。',
        '逐项读取visibleSources中的eventId、actorId和text；只依据这些可见事件原文、subjectEventIds、objective与dutyBoundary，判断本次互动是否形成一项可验证的职责贡献或失误。visibleSourceEventIds只是与visibleSources同序绑定的来源索引，不能代替阅读text。不得补造现场事实。',
        '不得选择或建议任何路线、选项、策略，也不得输出推荐行动或预设结果。',
        '最多返回一个claim。证据不足、只有含糊表态或没有可验证行动时，claims返回空数组，并在noClaimReason中简要说明；有claim时noClaimReason必须为null。',
        'category只能是observation,communication,preparation,restraint,remediation。',
        'level只能是minor_failure,clear_failure,severe_failure,limited_effective,reliable,critical_contribution。',
        'dutyRelevance只能是direct,supporting,overreach。有效贡献不能标为overreach；失败必须remediationNeeded=true，其他情况必须为false。',
        'sourceEventIds只能引用visibleSourceEventIds，且至少包含一个subjectEventIds；critical_contribution至少引用两个来源。rationale只解释来源如何支持质性判断。',
        '不得输出指标ID、指标数值、数值变化、胜负、历史节点状态、职责等级、存档修改或任何额外字段。',
        '只返回JSON字段claims,noClaimReason；claim每项只有category,level,dutyRelevance,sourceEventIds,rationale,remediationNeeded。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function campaignEvidenceResponse(
  request: CampaignEvidenceAssessmentRequest,
  content: Record<string, unknown>,
) {
  return parseCampaignEvidenceAssessmentResponse(request, {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    interactionId: request.interactionId,
    claims: content.claims,
    noClaimReason: content.noClaimReason,
  });
}

function validateWorldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  return assertAiWorldEvolutionResponseMatchesRequest(
    request,
    parseAiWorldEvolutionResponse(worldResponse(request, content)),
  );
}

function worldRepairInstruction(
  request: AiWorldEvolutionRequest,
  content: Record<string, unknown>,
  feedback: string,
): string {
  const selectedAction = request.allowedActions.find(
    (action) => action.actionTag === content.actionTag,
  );
  const destinationInstruction =
    selectedAction?.allowedLocationIds.length === 1
      ? `所选动作的唯一合法目的地是${selectedAction.allowedLocationIds[0]}，destinationLocationId必须返回这个完整ID。`
      : selectedAction?.allowedLocationIds.length === 0
        ? '所选动作不允许移动，destinationLocationId必须返回null。'
        : '';
  const completionInstruction =
    selectedAction?.completion === 'required'
      ? `该动作必须在本轮自行完成“${selectedAction.description}”，不得提问、等待或把回答交给别人，responseRequiredFromCharacterIds必须为空，并把${selectedAction.actionTag}原样写入completedActionTag。`
      : '';
  const obligationInstruction =
    request.interaction?.obligationId != null
      ? `当前人物正在处理${request.interaction.obligationKind ?? 'respond'}义务，interactionObligationResolution必须按实际结果返回允许枚举之一。`
      : '若本轮声明responseRequiredFromCharacterIds，还必须声明interactionObligationKind；否则两者都不得虚构。';
  return `上一个提案未通过本地契约校验：${feedback}。${destinationInstruction}${completionInstruction}${obligationInstruction}只修正非法字段，保持当前人物、玩家原话和现场连续性，重新返回完整JSON。`;
}

async function requestJson(
  config: DeepSeekConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  const response = await config.fetcher(config.endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2,
      max_tokens: config.maxTokens,
      response_format: { type: 'json_object' },
      thinking: { type: 'disabled' },
      stream: false,
    }),
    signal,
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new ProviderFailure('access_denied');
    }
    if (response.status === 429) throw new ProviderFailure('rate_limited');
    throw new ProviderFailure('unavailable');
  }
  let value: unknown;
  try {
    value = await response.json();
    return parseContent(value);
  } catch (error) {
    if (error instanceof ProviderFailure) throw error;
    throw new ProviderFailure('invalid_response');
  }
}

async function requestJsonWithOneStructuralRetry(
  config: DeepSeekConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  try {
    return await requestJson(config, messages, signal);
  } catch (error) {
    if (!(error instanceof ProviderFailure) || error.kind !== 'invalid_response') throw error;
    return requestJson(
      config,
      [
        ...messages,
        {
          role: 'user',
          content:
            '上一次输出不是完整、可解析的JSON，可能在结束前被截断。请压缩措辞，严格按既定字段和数量上限重新生成完整JSON；不要添加解释、Markdown或代码围栏。',
        },
      ],
      signal,
    );
  }
}

async function summarizeNarrative(
  config: DeepSeekConfig,
  request: NarrativeSummaryRequest,
  signal: AbortSignal,
) {
  const content = await requestJsonWithOneStructuralRetry(config, summaryMessages(request), signal);
  try {
    return parseNarrativeSummaryResponse(request, {
      contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
      requestId: request.requestId,
      paragraphs: content.paragraphs,
    });
  } catch {
    throw new ProviderFailure('invalid_response');
  }
}

async function assessEvidence(
  config: DeepSeekConfig,
  request: CampaignEvidenceAssessmentRequest,
  signal: AbortSignal,
) {
  const messages = campaignEvidenceMessages(request);
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
  try {
    return campaignEvidenceResponse(request, content);
  } catch (error) {
    const feedback = error instanceof Error ? error.message.slice(0, 240) : 'contract error';
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: `上一个质性证据判断未通过本地契约校验：${feedback}。只修正来源引用、枚举、失败与补救关系或claim/noClaim互斥；不得增加路线、指标、数值、胜负、节点或职责等级。重新返回完整JSON。`,
        },
      ],
      signal,
    );
    try {
      return campaignEvidenceResponse(request, repaired);
    } catch {
      throw new ProviderFailure('invalid_response');
    }
  }
}

function providerFor(config: DeepSeekConfig): AiGatewayProvider {
  return {
    summarize: (request, signal) => summarizeNarrative(config, request, signal),
    assessCampaignActionEvidence: (request, signal) => assessEvidence(config, request, signal),
    async arbitrateScene(request, signal) {
      const messages = arbitrationMessages(request);
      const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
      let result;
      let repairedOnce = false;
      try {
        result = arbitrationResponse(request, content);
      } catch (error) {
        const feedback = error instanceof Error ? error.message.slice(0, 240) : 'contract error';
        const repaired = await requestJsonWithOneStructuralRetry(
          config,
          [
            ...messages,
            { role: 'assistant', content: JSON.stringify(content) },
            {
              role: 'user',
              content: `上一个仲裁未通过本地契约校验：${feedback}。重新阅读triggerEvent与visibleEvents，修正交际功能、回应必要性、承接事件、沉默依据、候选人、数量、角色、次序或理由，重新返回完整JSON。`,
            },
          ],
          signal,
        );
        try {
          result = arbitrationResponse(request, repaired);
        } catch {
          throw new ProviderFailure('invalid_response');
        }
        repairedOnce = true;
      }
      if (result.turns.length > 0 || repairedOnce) return result;
      const reviewed = await requestJsonWithOneStructuralRetry(
        config,
        [
          ...messages,
          { role: 'assistant', content: JSON.stringify(content) },
          {
            role: 'user',
            content:
              '请复核“无人回应”是否真的符合上下文。重新阅读triggerEvent之前的visibleEvents，尤其检查短句是否省略主语并承接最近发言。问题或请求必须有primary；只有silenceReason确实成立时才能保持空turns。重新返回完整JSON。',
          },
        ],
        signal,
      );
      try {
        return arbitrationResponse(request, reviewed);
      } catch {
        throw new ProviderFailure('invalid_response');
      }
    },
    async evolveWorld(request, signal) {
      const messages = worldMessages(request);
      const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
      try {
        return validateWorldResponse(request, content);
      } catch (error) {
        const feedback = error instanceof Error ? error.message.slice(0, 240) : 'contract error';
        const repaired = await requestJsonWithOneStructuralRetry(
          config,
          [
            ...messages,
            { role: 'assistant', content: JSON.stringify(content) },
            {
              role: 'user',
              content: worldRepairInstruction(request, content, feedback),
            },
          ],
          signal,
        );
        try {
          return validateWorldResponse(request, repaired);
        } catch {
          throw new ProviderFailure('invalid_response');
        }
      }
    },
  };
}

export function createDeepSeekProvider(options: DeepSeekProviderOptions): AiGatewayProvider {
  return providerFor(parseOptions(options));
}
