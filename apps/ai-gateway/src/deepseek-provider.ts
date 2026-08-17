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
import { contractDiagnostic, safeContractIssue } from './provider-diagnostic';
import {
  requestJsonWithOneStructuralRetry,
  type DeepSeekFetcher,
  type DeepSeekRequestConfig,
} from './deepseek-request-json';
import { normalizeProviderSupportingActorUpdates } from './supporting-actor-updates';
import { normalizeProviderWorldScreenplay } from './world-screenplay';

const LOCAL_NEXT_DECISION_MS = 45_000;

export interface DeepSeekProviderOptions {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher?: DeepSeekFetcher;
  readonly maxTokens?: number;
}

type DeepSeekConfig = DeepSeekRequestConfig;

function worldUserPayload(
  request: AiWorldEvolutionRequest,
  visibleEvents: AiWorldEvolutionRequest['visibleEvents'],
  actor: Omit<AiWorldEvolutionRequest['actor'], 'relevantMemories'>,
  supportingActors: readonly unknown[],
  lastActorEventId: string | null,
  latestPlayerEventId: string | null,
) {
  return {
    worldRevision: request.worldRevision,
    turnMode: request.turnMode,
    interaction: request.interaction,
    followup: request.followup,
    playerRole: '刘备帐下没有留名的亲卫',
    requiredOutcome:
      request.allowedActions.length === 1 && request.allowedActions[0]!.completion === 'required'
        ? request.allowedActions[0]!.description
        : null,
    actor,
    supportingActors,
    requiredSceneSpeakerIds: request.requiredSceneSpeakerIds ?? [],
    presentCharacters: request.presentCharacters,
    encounterableCharacters: request.encounterableCharacters,
    visibleEvents,
    replyToEventId: request.replyToEvent?.eventId ?? null,
    lastActorEventId,
    latestPlayerEventId: request.playerInput === undefined ? null : latestPlayerEventId,
    continuationBoundaryEventId: visibleEvents.at(-1)?.eventId ?? null,
    responseExpectation: request.responseExpectation,
    currentAttractor: request.currentAttractor,
    mayAdvanceAttractor: request.mayAdvanceAttractor,
    allowedActions: request.allowedActions,
    allowedEffects: request.allowedEffects,
    continuityCreationIds: request.continuityCreationIds,
    constraints: request.constraints,
    simulationTimeMs: request.simulationTimeMs,
  };
}

function parseOptions(options: DeepSeekProviderOptions): DeepSeekConfig {
  const url = new URL(options.baseUrl);
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') {
    throw new TypeError('DeepSeek baseUrl must be an HTTPS URL without embedded credentials');
  }
  const model = options.model.trim();
  const apiKey = options.apiKey.trim();
  const maxTokens = options.maxTokens ?? 2_048;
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

function worldMessages(request: AiWorldEvolutionRequest) {
  const visibleEvents = [
    ...new Map(request.visibleEvents.map((event) => [event.eventId, event])).values(),
  ];
  const lastActorEventId =
    [...visibleEvents].reverse().find((event) => event.actorId === request.actor.characterId)
      ?.eventId ?? null;
  const latestPlayerEventId =
    [...visibleEvents].reverse().find((event) => event.actorId === 'player')?.eventId ?? null;
  const { relevantMemories: _duplicatedMemories, ...actor } = request.actor;
  void _duplicatedMemories;
  const supportingActors = (request.supportingActors ?? []).map((supporting) => {
    const { relevantMemories: _supportingMemories, ...supportingActor } = supporting.actor;
    void _supportingMemories;
    return { ...supporting, actor: supportingActor };
  });
  return [
    {
      role: 'system',
      content: [
        '你是一个有明确停止点的历史现场提案器，不是决定游戏规则的上帝叙事者。actor是本场行动主责人物；supportingActors是本地批准、可在同一小场景中自然承接的配角。',
        '1. 每个人物只能依据自己在actor或supportingActors中对应的档案、知识、信念、意图、承诺、未决事项和共同visibleEvents行动；constraints不可违反。不得把一人的私有状态借给另一人。',
        '1.1. actor.persona、values、taboos、speechStyle、addressGuidance和reactionTraits都是同一人物档案的有效约束，不是装饰词。结合当前事件、情绪、关系和职责选择其中真正被触发的部分，落实到判断、句式与行动；不要每轮复述档案，也不要把单一特征机械放大成固定口癖。',
        '1.1.1. 人物档案是创作约束，不是本场已经发生的事件清单。档案中的概括、能力、缺陷和长期经验只能影响人物怎样判断与表达；除非同一事实同时出现在actor.knowledge或visibleEvents，不得把它写成本场前已经发生的具体经历、证据或他人行为。',
        '1.1.2. 人物可以表达偏好、怀疑、期待和推断；但把某个人的能力、动机、经历或现场外行为说成确定事实时，依据必须存在于actor.knowledge、beliefs或visibleEvents。依据不足时保留不确定性，不得为了维护立场而补造证据。',
        '1.2. presentCharacters是当前与actor同地点、可公开感知的人物完整名单，仅含公开身份。不得把名单中人物写成不在场，也不得生成建立在错误在场认知上的旁白、避听指示或私下交流；除非visibleEvents已明确建立离开、隔绝或私语条件。可以谈到名单外人物，但不得直接向其说话、转身面对、观察或等待其回答，也不得用临时身份把缺席者写成已在眼前。只有actor与supportingActors可使用characterDialogue发言，presentCharacters本身不授权台词，也不包含私有知识。',
        '1.3. encounterableCharacters不是已经在场的人物；只有所选allowedAction明确列入establishCharacterIds的人物，才可在本轮先建立相遇后被称呼或交棒。不得自行从附近人物中挑人出现。',
        '2. actionTag必须从allowedActions选择。destinationLocationId只能取所选动作allowedLocationIds中的值；列表为空时必须返回null；列表只有一个值时，该地点已由本地规则决定，返回这一个ID，不得另选地点。',
        '3. turnMode=story_advance时，本轮没有新玩家发言：不得回应旧玩家输入，不得重讲已有动机、决定、准备或上一轮台词；根据当前人物状态自然产生下一项新变化。',
        '3.0.1. story_advance动作只有一个allowedLocationIds时，这是本地规则已经决定的唯一目的地；从action.description读取中文现场名，在phase=action_result的stageDirection中明确写出已经抵达，不能只写态度、打算、询问、等待，不能仍停在原地、折返或写成相反方向。',
        '3.1. requiredOutcome非空时，它是本轮必须在screenplay中真实、可见地完成的最低结果；不能只询问、叩门、等待、猜测、准备、打算或停在结果之前。若要求确认人物不在，必须写出可靠在场者的明确说明，或经过等待后无人回应/无人开门的可观察结果。',
        '3.1.1. requiredOutcome描述当前结构化现场机会时，本轮只收束这一项机会，不得退回前一机会，也不得提前跳到后一机会。visibleEvents中的玩家原话与行动，以及actor已经保存的信念、意图、承诺、未决事项和关系变化都是既成世界状态；必须让本轮结果承接这些影响，不能把过程还原成玩家从未介入的默认版本。',
        '3.2. 所选动作及其历史推进、目的地、完成声明只属于actor。completion=required时必须由actor形成完整可见结果，不能提出需要当场回答的问题或请求；responseRequiredFromCharacterIds必须为空，并把所选actionTag原样写入completedActionTag。supportingActors可以自然回应，但不能代替actor完成动作或提交历史推进。completion=open才允许按9.2交棒，且completedActionTag必须为null。',
        '4. latestPlayerEventId只引用visibleEvents中已经给出的玩家原话；不得改写、润色、续写或归因给其他人物。该ID为null时，玩家没有新的说话、同意、承诺或行动。',
        '4.1. 不得提前排定“明日、后日再来”或第二次、第三次拜访；只有当前未遇已经发生后，人物才能基于该结果决定下一步。',
        '5. 以visibleEvents和结构化状态为准，不得把已经完成的行动再次宣称为本轮新结果。最近的visibleEvents已经展示给玩家：不得概括、改写或换一种说法复述最近的visibleEvents中的动作、结果、环境变化或台词，也不得用上一段结论作为新段落的开头再讲一遍。只写由既成事实产生的下一项新变化、新判断、新回答或新行动；screenplay每一项必须给玩家新增可感知信息。相同称呼或必要的短确认可以自然出现，但不能借此重述剧情。',
        '5.1. 同一现场节拍里已有其他人物先回应时，当前人物必须承接那句公开回应带来的新局面，形成自己的判断或行动；不得覆盖前一个人物已经形成的结果。',
        '6. 玩家只说笑声、语气词或含义不明的短句时，只能自然地注意、简短询问或顺势回应；不得替玩家虚构理由、态度、承诺、职责或已经完成的行动，也不得因此产生evidence或beliefUpdates。',
        '7. 玩家角色是刘备帐下没有留名的亲卫。称谓必须结合baseRelationToPlayer、relationshipAttitude和已记录证据；任何称谓都不是禁词，但称谓本身不能建立关系。叙述只能称“你”或“亲卫”，绝不能出现“玩家”这个开发词。',
        '7.1 turnMode=observer_reaction时，你只是被现场触发的观察者：可以插话或表现情绪，但不能移动场景、完成历史节点或替任何人承诺。',
        '7.2 responseExpectation=required时必须直接回应对应玩家事件；optional时可简短承接或用行动自然回应；none时不要为了礼貌机械复述玩家原话，可以直接让现场继续。回应与推进当前现场可以发生在同一组screenplay中。',
        '7.2.1. 玩家要求当前人物执行一项此刻即可完成的询问、观察或现场行动时，本轮必须实际执行、明确拒绝或说明现场为何不能执行；只说“好”“可以问问”、环顾寻找目标或复述打算都不算完成。若请求是向他人询问且presentCharacters中确有合适对象，应直接称呼该人物并按9.2声明回答交棒；若没有合适的在场者，应明确说明当下无人可问，不能临时创造陌生人在场。',
        '7.3 turnMode=npc_reply时，replyToEvent是另一位人物刚刚公开交给本场人物的问题或请求；requiredSceneSpeakerIds中的每个人都必须用自己的characterDialogue直接作答，不得把这句话算作玩家原话，也不得跳到下一场。',
        '7.4. playerResponseExpectation只能是none、requested、duty_required。只有批准人物在本轮最后一个screenplay项中用characterDialogue明确面对player，并且现场在此停下来等亲卫回答时才使用requested；职责明确要求立即答复或行动时才使用duty_required。声明等待后不能再写动作、旁白、他人台词或结果。普通称呼、修辞问句、可选邀请、已经能自行继续的安排或仅仅提到亲卫都用none。它不能与NPC跟进或required动作同时存在。',
        '8. 把输出写成玩家可读的现场微场景。screenplay按数组顺序就是玩家看到的顺序，通常返回3至6项；每一项必须且只能填写stageDirection、characterDialogue、ambientVoice三个语义槽位之一。人物开口前后的动作要拆开，不要复述已经发生的内容。',
        '8.1. stageDirection只有phase,text，可自由写可观察动作、神态、环境、时间变化与行动结果；不得把人物说出口的完整台词藏在旁白中。它是自由旁白，不按引号、冒号、关键词或句式做本地拦截。characterDialogue只有phase,speakerId,addressedCharacterIds,可选delivery,text；speakerId必须取actor.characterId或supportingActors中的actor.characterId，text只含该人物真正说出口的话，不写引号、说话人标签、括号动作或旁白。ambientVoice用于歌声、门内声音、远处呼喊等不归属于批准人物的声音，不能借此代替在场人物发言。',
        '8.1.1. 通用拆分示例：把“甲拱手道：请容我一试。”拆成stageDirection“甲拱手。”与speakerId为甲的characterDialogue“请容我一试。”。合法的旗号文字、书信文字或环境文字即使含引号、冒号也仍可留在stageDirection。',
        '8.1.2. 同一人物可多次开口，多个人物也可自然承接；每次发言各写一个characterDialogue并保持现场顺序。addressedCharacterIds只列该次发言明确面对的人；对亲卫说话使用player。delivery只在确实改变读法时使用，尽量不超过16字，没有必要时省略。所选动作presentation=dialogue时actor必须至少说一次；presentation=stage_direction时至少有一项stageDirection。requiredSceneSpeakerIds中的每个人都必须至少说一次，并按该数组顺序首次开口；插话者因此仍可先于主要回应者。',
        '8.1.3. actor仍是唯一行动主责人。supportingActors不是额外回合，也不能再发起新的多人链；本次输出在一个自然停止点结束。',
        '8.2. screenplay每一项都要声明phase=current_scene或action_result。没有移动时全部使用current_scene；移动行动中，抵达目的地前的台词和动作使用current_scene，抵达及此后可见结果使用action_result。一旦进入action_result，后续项不得回到current_scene。',
        '9. 不得输出关系数值。actor的结构化变化放在顶层并受allowedEffects与continuityCreationIds约束。每位实际发言的supportingActor必须有且只有一项同ID的supportingActorUpdates；每项只能含actorId,interactionObligationResolution,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState，不得复制顶层的动作、目的地、时间或推进字段。其变化受该人物自己的allowedEffects与continuityCreationIds约束；仅保存现场记忆且无额外变化时返回空数组、null与当前emotionalState。若该supportingActor.interaction.obligationId非null，还必须按真实结果填写interactionObligationResolution，否则填null。承诺必须由对应人物在characterDialogue中明确说出，不能把听见、考虑、请求、礼貌回应或别人的决定写成承诺。',
        '9.0.1. progressionAttractorId只能返回null或currentAttractor.attractorId。只有mayAdvanceAttractor=true、screenplay中出现phase=action_result的项、requiredOutcome明确要求完成该原著节点且本轮可见结果确实完成时才能申报；仅讨论、打算、复述、靠近节点或只收束未映射的现场机会时必须返回null。',
        '9.1. allowedEffects为空时，evidence、beliefUpdates、knowledgeUpdates、intentionUpdates、commitmentUpdates、matterUpdates必须全部返回空数组，relationshipAttitudeUpdate必须返回null；不要为普通移动桥接新增人物状态。',
        '9.2. characterDialogue.addressedCharacterIds只表示该speakerId本次明确对谁说话。当前微场景已经合并requiredSceneSpeakerIds的既定回应，不要再把他们写入responseRequiredFromCharacterIds。只有本场之外确需下一次调用的新义务才可交棒，并受followup名额约束；普通提及不建立义务。',
        '9.3. turnMode=npc_reply且interaction.obligationId非null时，interactionObligationResolution必须按本轮真实结果返回answered、accepted_by_action、refused、deferred或silence之一；否则必须返回null。拒绝和延期可以是符合人物性格的完整结果，不得为了关闭义务强迫人物同意。',
        '10. simulationTimeMs是叙事进度，不对应现实等待时间，也不得写入剧情。下一次人物决策时间由本地运行时确定，AI不得返回调度时间。',
        '只返回JSON字段：actionTag,screenplay,responseRequiredFromCharacterIds,playerResponseExpectation,interactionObligationKind,interactionObligationResolution,timeAdvanceMs,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,supportingActorUpdates,relationshipAttitudeUpdate,emotionalState,destinationLocationId,completedActionTag,progressionAttractorId。screenplay每项只能是{stageDirection:{phase,text}}、{characterDialogue:{phase,speakerId,addressedCharacterIds,可选delivery,text}}、{ambientVoice:{phase,sourceLabel,text}}之一。',
      ].join('\n'),
    },
    {
      role: 'user',
      content: JSON.stringify(
        worldUserPayload(
          request,
          visibleEvents,
          actor,
          supportingActors,
          lastActorEventId,
          latestPlayerEventId,
        ),
      ),
    },
  ];
}

function worldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  const selectedAction = request.allowedActions.find(
    (action) => action.actionTag === content.actionTag,
  );
  const beats = normalizeProviderWorldScreenplay(content.screenplay, [
    request.actor.characterId,
    ...(request.supportingActors ?? []).map((supporting) => supporting.actor.characterId),
  ]);
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: content.actionTag,
    beats,
    establishedCharacterIds:
      selectedAction?.establishCharacterIds ?? content.establishedCharacterIds ?? [],
    responseRequiredFromCharacterIds:
      selectedAction?.requiredFollowupCharacterIds ??
      content.responseRequiredFromCharacterIds ??
      [],
    playerResponseExpectation: content.playerResponseExpectation ?? 'none',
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
    supportingActorUpdates: normalizeProviderSupportingActorUpdates(
      request,
      beats,
      content.supportingActorUpdates ?? [],
    ),
    relationshipAttitudeUpdate: content.relationshipAttitudeUpdate,
    emotionalState: content.emotionalState,
    destinationLocationId: content.destinationLocationId,
    completedActionTag: content.completedActionTag,
    progressionAttractorId: content.progressionAttractorId ?? null,
    nextDecisionInMs: LOCAL_NEXT_DECISION_MS,
  };
}

function arbitrationMessages(request: AiSceneArbitrationRequest) {
  return [
    {
      role: 'system',
      content: [
        '你是历史现场的发言次序仲裁器，不生成对白、动作或剧情结果。',
        '先结合triggerEvent与visibleEvents判断这句话在当前上下文中的交际功能speechAct：question,request,proposal,action,statement,acknowledgement,emotion,unclear。不要按句子长短、是否点名或是否带问号机械分类；省略主语的短句也可能承接上一条公开事件。若承接前文，continuationEventId返回被承接的既有事件ID，否则为null。',
        'responseNeed只能是required,optional,none。question或request必须为required；required必须选择primary。只有玩家行动本身已经表达完毕、确实无人能答、社交上无需回应或有意义的现场沉默时才可无人回应。silenceReason只能是player_action_speaks_for_itself,no_available_actor_can_answer,no_social_response_warranted,deliberate_scene_silence；有人回应时必须为null。',
        '只能从candidates选择0至2人，不能重复；最多一个primary和一个interjector。',
        '明确被叫到的人通常回应，但不是强制；更紧迫的保护、权责、专长、情绪或连续性义务可以先插话，也可以让被叫者沉默。若同时选择两人，插话者必须排在主要回应者之前。',
        '玩家向某位在场人物提出明确、可回答的问题时，通常必须把该人物列为primary；只有公开身份、知识边界、权责或紧急现场能解释其沉默时才可省略。不能因为场景目标可以继续推进就返回空turns，也不能用推进剧情代替回答。',
        '没有点名但承接上一条公开发言的问题或请求，通常由recentInterlocutor回答；没有recentInterlocutor时由sceneLead回答。',
        '玩家的言语直接触发候选人的保护性反应特征时，若同时保留被叫者的主要回应，应让保护性interjector先反应、primary再处理现场。',
        '根据公开角色、质性态度、活动意图、reactionTraits及现场原话判断。不要假设候选人的秘密知识。',
        '同一句话不要求人人回应；只有responseNeed=none并且silenceReason成立时返回空turns。',
        'sceneContinuation只能是hold,may,continue：hold表示先处理玩家问题而暂不推动现场；may表示回应时可以自然顺势发展；continue表示即使无需NPC专门回应，现场也应由sceneLead继续。它不决定任何历史结果。',
        'reason只能是addressed,recent_exchange,protective_reaction,authority_duty,expertise,emotional_pressure,continuity_obligation。',
        '只返回JSON字段speechAct,responseNeed,sceneContinuation,continuationEventId,silenceReason,turns；turns每项只有actorId,role,reason。有人回应时silenceReason为null；无人回应时必须给出silenceReason。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function arbitrationResponse(request: AiSceneArbitrationRequest, content: Record<string, unknown>) {
  const sceneContinuation =
    content.sceneContinuation ?? (content.responseNeed === 'none' ? 'continue' : 'may');
  return assertAiSceneArbitrationMatchesRequest(
    request,
    parseAiSceneArbitrationResponse({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: content.speechAct,
      responseNeed: content.responseNeed,
      sceneContinuation,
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
  return `上一个提案未通过本地契约校验：${feedback}。${destinationInstruction}${completionInstruction}${obligationInstruction}批准人物的发言必须留在对应speakerId的characterDialogue.text，必要的短状态只放characterDialogue.delivery，stageDirection不得承载人物台词；screenplay每项只能填写一个语义槽位。supportingActorUpdates每项只能含actorId,interactionObligationResolution,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState。只修正非法字段，保持人物、玩家原话和现场连续性，重新返回完整JSON。`;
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
  } catch (error) {
    throw new ProviderFailure(
      'invalid_response',
      undefined,
      contractDiagnostic('contract_validation', error),
    );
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
    const feedback = safeContractIssue(error);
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
    } catch (finalError) {
      throw new ProviderFailure(
        'invalid_response',
        undefined,
        contractDiagnostic('contract_validation', error, finalError),
      );
    }
  }
}

async function arbitrateScene(
  config: DeepSeekConfig,
  request: AiSceneArbitrationRequest,
  signal: AbortSignal,
) {
  const messages = arbitrationMessages(request);
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
  let result;
  try {
    result = arbitrationResponse(request, content);
  } catch (error) {
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: `上一个仲裁未通过本地契约校验：${safeContractIssue(error)}。重新阅读triggerEvent与visibleEvents，修正交际功能、回应必要性、现场继续意图、承接事件、沉默依据、候选人、数量、角色、次序或理由，重新返回完整JSON。`,
        },
      ],
      signal,
    );
    try {
      return arbitrationResponse(request, repaired);
    } catch (finalError) {
      throw new ProviderFailure(
        'invalid_response',
        undefined,
        contractDiagnostic('contract_validation', error, finalError),
      );
    }
  }
  return result;
}

async function evolveWorld(
  config: DeepSeekConfig,
  request: AiWorldEvolutionRequest,
  signal: AbortSignal,
) {
  const messages = worldMessages(request);
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal);
  try {
    return validateWorldResponse(request, content);
  } catch (error) {
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: worldRepairInstruction(request, content, safeContractIssue(error)),
        },
      ],
      signal,
    );
    try {
      return validateWorldResponse(request, repaired);
    } catch (finalError) {
      throw new ProviderFailure(
        'invalid_response',
        undefined,
        contractDiagnostic('contract_validation', error, finalError),
      );
    }
  }
}

function providerFor(config: DeepSeekConfig): AiGatewayProvider {
  return {
    summarize: (request, signal) => summarizeNarrative(config, request, signal),
    assessCampaignActionEvidence: (request, signal) => assessEvidence(config, request, signal),
    arbitrateScene: (request, signal) => arbitrateScene(config, request, signal),
    evolveWorld: (request, signal) => evolveWorld(config, request, signal),
  };
}

export function createDeepSeekProvider(options: DeepSeekProviderOptions): AiGatewayProvider {
  return providerFor(parseOptions(options));
}
