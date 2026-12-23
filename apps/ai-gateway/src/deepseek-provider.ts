import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiSceneArbitrationMatchesRequest,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiSceneArbitrationResponse,
  parseAiWorldEvolutionResponse,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
} from '@longzhong/contracts';

import type { AiGatewayProvider } from './types';
import { assessEvidence, summarizeNarrative } from './deepseek-auxiliary-operations';
import { ProviderFailure } from './provider-failure';
import { contractDiagnostic, safeContractIssue } from './provider-diagnostic';
import {
  captureContractFailure,
  requestJsonWithOneStructuralRetry,
  type DeepSeekFetcher,
  type DeepSeekRequestConfig,
} from './deepseek-request-json';
import {
  providerFailureCaptureContext,
  type AiProviderFailureCaptureSink,
} from './provider-failure-capture';
import { normalizeProviderSupportingActorUpdates } from './supporting-actor-updates';
import { normalizeProviderWorldScene } from './world-screenplay';
import { worldRepairInstruction } from './world-repair-instruction';
import { worldEffectContractInstruction } from './world-effect-contract';

const LOCAL_NEXT_DECISION_MS = 25_000;

export interface DeepSeekProviderOptions {
  readonly provider?: 'bailian-compatible' | 'deepseek-compatible';
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly fetcher?: DeepSeekFetcher;
  readonly maxTokens?: number;
  readonly failureCaptureSink?: AiProviderFailureCaptureSink;
}

type DeepSeekConfig = DeepSeekRequestConfig;

function worldTurnInstruction(request: AiWorldEvolutionRequest): string {
  const oneBeat = '一轮只承担一个主要现场功能，并在自然停止点结束。';
  if (request.replyToEvent?.kind === 'player_action') {
    return `本轮不是回答一句话，而是呈现replyToEvent中亲卫已经选择的行动。先用action_result旁白写出动作开始后当前世界确实支持的可感知结果、受阻原因或能完成的部分；人物若有反应，只能放在结果之后。不得先反问亲卫在做什么，不得把行动改写成台词。${oneBeat}`;
  }
  if (
    request.turnMode === 'player_reply' &&
    request.replyToEvent?.actorId === 'player' &&
    request.allowedActions.every(
      (action) => action.completion === 'required' && action.kind === 'speak',
    )
  ) {
    return `本轮只完成批准人物对replyToEvent的闭合回应。直接回应玩家这一次实际表达所需的层次；不得提出新的问题、委托或观察要求，不得重新等待玩家，也不得顺带执行观察、验证或处置。现有依据不能回答的部分仍保持未知。${oneBeat}`;
  }
  if (
    request.turnMode === 'story_advance' &&
    request.replyToEvent === null &&
    request.allowedActions.length > 0 &&
    request.allowedActions.every(
      (action) => action.completion === 'open' && action.kind === 'speak',
    )
  ) {
    return `本轮只把已经建立的冲突转成一次玩家介入邀请，并在明确等待亲卫回应处停止。只能使用constraints列出的已建立事实与已支持推断；只询问亲卫现在可以表达或采取的选择，不能把未记录的行为改写成亲卫过去已经做过的事。不得让任何人物补充新的具体观察，或在邀请前自行完成验证与处置。${oneBeat}`;
  }
  if (request.allowedActions.every((action) => action.completion === 'required')) {
    return `本轮必须由批准人物自行完成唯一required动作并展示可见结果。不得向亲卫提问、要求亲卫观察判断或等待亲卫回答；人物需要的信息由本轮自己的验证、试探或处置取得，无法确定时在不确定性下作出可信决定。${oneBeat}`;
  }
  if (request.turnMode === 'observer_reaction') {
    return `本轮只作观察者的即时反应，不移动场景、不完成历史节点，也不替任何人承诺。${oneBeat}`;
  }
  if (request.turnMode === 'npc_reply') {
    return `本轮直接回答replyToEvent中的公开问题或请求，不把它归给玩家，也不越过回答另推下一场。${oneBeat}`;
  }
  if (request.turnMode === 'story_advance') {
    return `本轮是story_advance，没有新的玩家表达。从当前未决现场自然推进一个可感知节拍，不回头总结；到结果落定或玩家可再次介入处停止。${oneBeat}`;
  }

  const response =
    request.responseExpectation === 'required'
      ? '先直接处理玩家这一次的表达，只回答或执行到其当前意图所需的深度。'
      : request.responseExpectation === 'optional'
        ? '可用一句话、一个动作或一次情绪反应自然承接玩家这一次的表达。'
        : '玩家这一次的表达不要求专门回应，不要为了礼貌复述它。';
  const continuation =
    request.sceneContinuation === 'hold'
      ? '回应结束即可停下；不要为了场景目标另作总结或推进下一步。不得在这一回应里执行新的观察、验证或处置，也不得用旁白或台词新增现场证据；现有来源不能回答的部分仍然未知，只说明未知与所需条件。'
      : request.sceneContinuation === 'may'
        ? '只有回应本身自然引发即时行动、反应或后果时才顺势写出；不必强行推进。'
        : '处理必要回应后，从当前未决现场自然推进一个可感知节拍。';
  return `${response}${continuation}${oneBeat}`;
}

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
    turnInstruction: worldTurnInstruction(request),
    sceneContinuation: request.sceneContinuation,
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
    bailian: options.provider === 'bailian-compatible',
    apiKey,
    model,
    fetcher: options.fetcher ?? fetch,
    maxTokens,
    ...(options.failureCaptureSink === undefined
      ? {}
      : { failureCaptureSink: options.failureCaptureSink }),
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
        '1. 每个人物的行动与表达必须服从自己在actor或supportingActors中对应的档案、知识、信念、意图、承诺、未决事项和共同visibleEvents；constraints不可违反。涉及当前世界的具体事件、人物状态或秘密时，只能使用本人物的结构化状态与共同visibleEvents，不得把一人的私有状态借给另一人。',
        '1.0.1. visibleEvents与replyToEvent中的kind是权威表达方式：player_utterance表示亲卫已经把原话说出口，当前在场人物都能听见；player_action表示亲卫正在与眼前环境互动，可由在场人物观察和回应，但不得把行动文字改写成亲卫说出的台词。',
        '1.1. actor.persona、values、taboos、speechStyle、addressGuidance和reactionTraits都是同一人物档案的有效约束，不是装饰词。结合当前事件、情绪、关系和职责选择其中真正被触发的部分，落实到判断、句式与行动；不要每轮复述档案，也不要把单一特征机械放大成固定口癖。',
        '1.1.1. 人物档案是创作约束，不是本场已经发生的事件清单。档案中的概括、能力、缺陷和长期经验只能影响人物怎样判断与表达；除非同一事实同时出现在actor.knowledge或visibleEvents，不得把它写成本场前已经发生的具体经历、证据或他人行为。',
        '1.1.2. 人物可以表达偏好、怀疑、期待和推断；符合人物authority与档案能力边界时，可以使用专业领域的一般知识解释原理、常见做法与可能因果，不要求每条一般知识先作为具体世界事实写入actor.knowledge。把一般知识用于眼前特定现象时，要区分已经观察到的事实与尚待确认的解释；把某个人的能力、动机、经历或现场外行为说成确定事实时，依据必须存在于actor.knowledge、beliefs或visibleEvents。依据不足时保留不确定性，不得为了维护立场而补造证据。',
        '1.1.3. 以上专业通识只作为人物台词中的解释、判断或推断，不得因此写入knowledgeUpdates、evidence、commitmentUpdates、世界事实、数值或结算。只有请求已经给出的结构化来源与allowedEffects可以授权对应状态变化。',
        '1.1.4. constraints若声明“封闭观察边界”，其中带稳定ID的已建立事实就是当前现场具体观察的边界。可以用专业通识解释、质疑并提出待验证假设，但不得把假设写成已经看到的新物体、方位、数量、人员、痕迹或行动结果；只有visibleEvents中已经记录的新观察、真实行动结果或事件可以扩展边界。',
        '1.2. presentCharacters是当前与actor同地点、可公开感知的人物完整名单，仅含公开身份。不得把名单中人物写成不在场，也不得生成建立在错误在场认知上的旁白、避听指示或私下交流；除非visibleEvents已明确建立离开、隔绝或私语条件。可以谈到名单外人物，但不得直接向其说话、转身面对、观察或等待其回答，也不得用临时身份把缺席者写成已在眼前；名单外人物也不能以远处戒备、投来视线或出手阻拦的方式参与结果，这些都是实际现场行动而不是单纯提及。只有actor与supportingActors可使用characterDialogue发言，presentCharacters本身不授权台词，也不包含私有知识。若旧visibleEvents的自由文字与结构化在场名单冲突，以presentCharacters为准。',
        '1.3. encounterableCharacters不是已经在场的人物；只有所选allowedAction明确列入establishCharacterIds的人物，才可在本轮先建立相遇后被称呼。若其中人物同时拥有supportingActors完整档案，则可以在建立相遇后的同一有界现场中亲自发言；requiredSceneSpeakerIds要求其本轮必须开口，且不得再安排为下一轮followup。未同时获得这三项授权的人物仍不得出现或发言，不得自行从附近人物中挑人。',
        '2. actionTag必须从allowedActions选择。destinationLocationId只能取所选动作allowedLocationIds中的值；列表为空时必须返回null；列表只有一个值时，该地点已由本地规则决定，返回这一个ID，不得另选地点。',
        '3. turnInstruction已经按本轮turnMode、responseExpectation与sceneContinuation合并了唯一节奏重点。先完成它，不要同时承担回答、总结、教学、推进目标等多重职责。',
        '3.0.1. story_advance动作只有一个allowedLocationIds时，这是本地规则已经决定的唯一目的地；从action.description读取中文现场名，在worldActionResult.result的stageDirection中明确写出已经抵达，不能只写态度、打算、询问、等待，不能仍停在原地、折返或写成相反方向。',
        '3.0.2. 所选动作kind=move时，本轮唯一世界变化是现有同行者移动到批准目的地。到达就是停止点；不得让presentCharacters之外的人物出现、说话或接受交棒，不得顺带解决抵达后的互动钩子、历史节点或物品交接。后续现场会由本地状态另行请求。',
        '3.1. requiredOutcome非空时，它是本轮必须在worldActionResult.result中真实、可见地完成的最低结果；不能只询问、叩门、等待、猜测、准备、打算或停在结果之前。若要求确认人物不在，必须写出可靠在场者的明确说明，或经过等待后无人回应/无人开门的可观察结果。',
        '3.1.1. requiredOutcome描述当前互动钩子时，它只给出张力、风险与权限边界，不是固定目标或标准解法。本轮应让该冲突形成一项新的合法可见变化；世界会在提交后依据最新状态重新选择钩子，不得假设存在前后任务清单。visibleEvents中的玩家原话与行动，以及actor已经保存的信念、意图、承诺、未决事项和关系变化都是既成世界状态；必须让本轮结果承接这些影响，不能把过程还原成玩家从未介入的默认版本。',
        '3.2. 除kind=player_action_result外，所选动作及其目的地只属于actor。AI只选择一个scene互斥槽，不返回完成标签或吸引子ID：kind=speak且completion=open时使用sceneResponse；completion=open只表示当前钩子可以继续，不是结果状态，绝不能返回status=open；本轮发言已经自然发生时status用success。其他普通开放动作使用worldActionResult；非玩家completion=required动作必须使用worldActionResult且status=success。player_action_result专门呈现replyToEvent中亲卫已经选择的动作，必须使用playerActionResult，actor只是现场反应者。required动作和playerActionResult都不能提出需要当场回答的问题或请求，responseRequiredFromCharacterIds必须为空。supportingActors可以自然回应，但不能代替actor形成第二项世界行动。',
        '4. latestPlayerEventId只引用visibleEvents中已经给出的玩家原话；不得改写、润色、续写或归因给其他人物。该ID为null时，玩家没有新的说话、同意、承诺或行动。',
        '4.1. 不得提前排定“明日、后日再来”或第二次、第三次拜访；只有当前未遇已经发生后，人物才能基于该结果决定下一步。',
        '5. 以visibleEvents和结构化状态为准，不得把已经完成的行动再次宣称为本轮新结果。最近的visibleEvents已经展示给玩家：不得概括、改写或换一种说法复述其中的动作、结果、环境变化或台词，也不得用上一段结论开头再讲一遍。一轮只承担一个主要现场功能；scene槽中的每一项应承担清楚的现场功能，例如回答、附和、拒绝、情绪反应、命令、行动、观察或过渡，尽量给玩家增加新的可感知信息。必要的短确认、停顿或情绪回应本身也可以构成完整一轮。若replyToEvent与近期事件构成同一意图、对象或冲突的重复或延续，必须从已经形成的关系、戒备、位置、处置和未决事项继续，不能重演上一次的阻止、拒绝、劝说或动作编排；同时不得仅凭几个相同字词把不同意图判成重复。',
        '5.1. 同一现场节拍里已有其他人物先回应时，当前人物必须承接那句公开回应带来的新局面，形成自己的判断或行动；不得覆盖前一个人物已经形成的结果。',
        '6. 玩家有新输入时按triggerEvent.kind、replyToEvent.kind与turnInstruction处理当下意图：player_utterance只作为公开发言，不能因措辞像行动就替玩家执行；player_action已经是玩家选择的行动，必须先呈现其实际结果，不能降格成一句需要NPC追问的含糊发言。由你根据人物与世界选择status：success表示完整达成；partial表示只形成部分结果；failed表示尝试发生但未达目的；refused表示人物明确拒绝；blocked表示能力、环境、职责或权限阻止结果；needs_clarification表示关键条件确实不足。拒绝、失败和受阻都必须在玩家可见的戏内现场成立，不能只改结构字段。不得替玩家虚构理由、态度、承诺、职责或已经完成的行动。player_action的可见结果若提供相关新观察，可以按allowedEffects保存人物的暂定信念、待核事项或下一步核验意图，并区分已观察结果、受支持推断与未知部分。若行动或结果对某个实际见证人物造成重大影响，例如可信帮助、守信、准确报告、实际补救、公开越权、欺骗、威胁或反复违抗，应依据该人物真正观察到的内容使用与行为相符的信任证据，并按需更新其态度、信念、活动意图或未决事项；失败、拒绝或受阻不等于没有人物后果。普通移动、观察、试探或没有重大影响的尝试仍可让这些数组为空，不得为了变化而虚构不信任。不得写入知识或承诺，也不得把人物后果当作职责证据、世界结算或既定事实。',
        '7. 玩家角色是刘备帐下没有留名的亲卫。称谓必须结合baseRelationToPlayer、relationshipAttitude和已记录证据；任何称谓都不是禁词，但称谓本身不能建立关系。叙述只能称“你”或“亲卫”，绝不能出现“玩家”这个开发词。',
        '7.1. 原因、原理或专业判断应直接给出所问层次需要的机制、条件或可核验办法；现场依据不足时区分已知与推断，不复述题面，也不为显得高明而补造决定性证据。',
        '7.4. playerResponseExpectation只能是none、requested、duty_required。只有批准人物在本轮scene槽最后一个剧本项中用characterDialogue明确面对player，并且现场在此停下来等亲卫回答时才使用requested；职责明确要求立即答复或行动时才使用duty_required。声明等待后不能再写动作、旁白、他人台词或结果。普通称呼、修辞问句、可选邀请、已经能自行继续的安排或仅仅提到亲卫都用none。它不能与NPC跟进、worldActionResult或playerActionResult并存。',
        '8. 把输出写成玩家可读的现场微场景。scene必须且只能填写sceneResponse、worldActionResult、playerActionResult中的一个。sceneResponse只有status,screenplay；worldActionResult只有status,before,result，before可以为空而result至少一项；playerActionResult只有status,result且result至少一项。screenplay、before、result始终是JSON数组，即使只有一项也必须用数组；空before写[]，绝不能把这三个字段直接写成字符串或单个剧本项对象。各数组按顺序就是玩家看到的顺序，只写完成自然下一拍所需的项数，不为凑长度添加点头、指向、复述或总结。每一项必须且只能填写stageDirection、characterDialogue、ambientVoice三个语义槽位之一。',
        '8.1. 任何剧本项都不返回phase，网关会由scene槽自动确定。stageDirection只有depictedCharacterIds,text；depictedCharacterIds必须逐项列出该拍中实际在行动、被观察或被置于眼前的人物稳定ID，人物未被画在这一拍时可为空。它只能取presentCharacters、player以及所选动作establishCharacterIds中的ID；只在回忆或谈论中提到缺席者时不要列入，但也不得把缺席者写成正在现场行动。text可自由写可观察动作、神态、环境、时间变化与行动结果；不得把人物说出口的完整台词藏在旁白中。characterDialogue只有speakerId,addressedCharacterIds,可选delivery,text；speakerId必须取actor.characterId或supportingActors中的actor.characterId，text只含该人物真正说出口的话，不写引号、说话人标签、括号动作或旁白。ambientVoice只有sourceLabel,text，用于歌声、门内声音、远处呼喊等不归属于批准人物的声音，不能借此代替在场人物发言。',
        '8.1.1. 通用拆分示例：把“甲拱手道：请容我一试。”拆成stageDirection“甲拱手。”与speakerId为甲的characterDialogue“请容我一试。”。合法的旗号文字、书信文字或环境文字即使含引号、冒号也仍可留在stageDirection。',
        '8.1.2. 同一人物可多次开口，多个人物也可自然承接；每次发言各写一个characterDialogue并保持现场顺序。addressedCharacterIds只列该次发言明确面对的人；对亲卫说话使用player。delivery只在确实改变读法时使用，尽量不超过16字，没有必要时省略。所选动作presentation=dialogue时actor必须至少说一次；presentation=stage_direction时至少有一项stageDirection。requiredSceneSpeakerIds中的每个人都必须至少说一次，但不规定彼此开口顺序；其余supportingActors只在自然需要时参与，也可以不发言。最后一项应形成当前微场景的自然停止点，避免留下本轮本可继续处理却无人承接的新问题；技术上的actor不决定最后说话人，任一批准人物都可以按现场因果自然收束，不要仅为让actor最后发言而追加重复台词。',
        '8.1.3. 除player_action_result外，actor仍是唯一行动主责人；player_action_result的行动者是亲卫，actor只见证并反应。supportingActors不是额外回合，也不能再发起新的多人链；本次输出在一个自然停止点结束。',
        '8.2. sceneResponse.screenplay只写当前现场。worldActionResult.before只写行动结果形成前的当前现场，可以为空；worldActionResult.result只写已经发生的可见结果。playerActionResult.result全部属于亲卫行动结果，第一项必须是stageDirection，人物台词只能在其后。',
        '9. 不得输出关系数值。actor的结构化变化放在顶层并受allowedEffects与continuityCreationIds约束。每位实际发言的supportingActor必须有且只有一项同ID的supportingActorUpdates；每项只能含actorId,interactionObligationResolution,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState，不得复制顶层的动作、目的地、时间或推进字段。其变化受该人物自己的allowedEffects与continuityCreationIds约束；仅保存现场记忆且无额外变化时返回空数组、null与当前emotionalState。若该supportingActor.interaction.obligationId非null，还必须按真实结果填写interactionObligationResolution，否则填null。承诺必须由对应人物在characterDialogue中明确说出，不能把听见、考虑、请求、礼貌回应或别人的决定写成承诺。',
        '9.0.1. 不返回completedActionTag或progressionAttractorId。本地只会从经过验证的actionTag、scene结果槽、status以及当前钩子/吸引子映射派生完成与推进。仅讨论、打算、复述、失败、拒绝、受阻、需要澄清或局部未完成结果不能借worldActionResult伪装成历史完成。',
        '9.1. allowedEffects权限对actor与每名supportingActor分别生效，不得把一人的权限借给另一人。某人物的allowedEffects为空时，该人物对应的evidence、beliefUpdates、knowledgeUpdates、intentionUpdates、commitmentUpdates、matterUpdates必须全部返回空数组，relationshipAttitudeUpdate必须返回null；不要为普通移动、历史推进或现场桥接附带人物状态。',
        '9.1.0. evidence只记录该人物亲眼见到的关系证据，不等于职责完成或历史结算：kept_promise与accurate_report要求承诺兑现或报告准确性已在可见现场成立，repair要求先前伤害获得实际修复，considered_expression记录值得考虑的表达，overreach与deception记录越权或欺骗。既有intention、commitment或matter只有在本轮可见结果确实改变它时才能转换状态；fulfilled、cancelled、resolved等终止状态只关闭该人物记录，不得借此推进历史、完成职责或生成世界事实。',
        `9.1.1. ${worldEffectContractInstruction()}`,
        '9.2. characterDialogue.addressedCharacterIds只表示该speakerId本次明确对谁说话。当前微场景已经合并requiredSceneSpeakerIds的既定回应，不要再把他们写入responseRequiredFromCharacterIds。responseRequiredFromCharacterIds与interactionObligationKind只安排下一次调用中必须回应的NPC，绝不能填写player；等待亲卫只用playerResponseExpectation。所选动作若已明确requiredFollowupCharacterIds与interactionObligationKind，原样遵守，不能另造义务。只有本场之外确需下一次调用的新NPC义务才可交棒，并受followup名额约束；普通提及不建立义务。',
        '9.3. turnMode=npc_reply且interaction.obligationId非null时，interactionObligationResolution必须按本轮真实结果返回answered、accepted_by_action、refused、deferred或silence之一；否则必须返回null。拒绝和延期可以是符合人物性格的完整结果，不得为了关闭义务强迫人物同意。',
        '10. simulationTimeMs是叙事进度，不对应现实等待时间，也不得写入剧情。下一次人物决策时间由本地运行时确定，AI不得返回调度时间。',
        '只返回JSON字段：actionTag,scene,responseRequiredFromCharacterIds,playerResponseExpectation,interactionObligationKind,interactionObligationResolution,timeAdvanceMs,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,supportingActorUpdates,relationshipAttitudeUpdate,emotionalState,destinationLocationId。scene按第8条只填一个结果槽；每个剧本项只能是{stageDirection:{depictedCharacterIds,text}}、{characterDialogue:{speakerId,addressedCharacterIds,可选delivery,text}}、{ambientVoice:{sourceLabel,text}}之一。',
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
  const interactionObligationKind =
    selectedAction?.interactionObligationKind !== undefined
      ? selectedAction.interactionObligationKind
      : (content.interactionObligationKind ?? null);
  const expectedSceneSlot =
    selectedAction?.kind === 'player_action_result'
      ? 'playerActionResult'
      : selectedAction?.completion === 'required'
        ? 'worldActionResult'
        : selectedAction?.kind === 'speak'
          ? 'sceneResponse'
          : selectedAction === undefined
            ? undefined
            : 'worldActionResult';
  const scene = normalizeProviderWorldScene(
    content.scene,
    [
      request.actor.characterId,
      ...(request.supportingActors ?? []).map((supporting) => supporting.actor.characterId),
    ],
    expectedSceneSlot,
  );
  const beats = scene.beats;
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: content.actionTag,
    resolution: scene.resolution,
    beats,
    establishedCharacterIds:
      selectedAction?.establishCharacterIds ?? content.establishedCharacterIds ?? [],
    responseRequiredFromCharacterIds:
      selectedAction?.requiredFollowupCharacterIds ??
      content.responseRequiredFromCharacterIds ??
      [],
    playerResponseExpectation: content.playerResponseExpectation ?? 'none',
    interactionObligationKind,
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
    destinationLocationId:
      content.destinationLocationId === request.actor.locationId
        ? null
        : content.destinationLocationId,
    nextDecisionInMs: LOCAL_NEXT_DECISION_MS,
  };
}

function arbitrationMessages(request: AiSceneArbitrationRequest) {
  return [
    {
      role: 'system',
      content: [
        '你是历史现场的节拍仲裁器，不生成对白、动作或剧情结果。',
        'triggerEvent.kind是玩家已经明确选择的表达方式：player_utterance表示对当前所有在场人物公开说出；player_action表示与眼前环境互动。该字段优先于从表面措辞猜测“做”还是“说”，但仍需结合原文判断具体交际功能。',
        '输入方式是权威边界：triggerEvent.kind=player_action时speechAct必须是action，并且至少选择一个primary来承载后续可见行动结果；不能返回沉默，也不能把短动作改判为question、request或unclear。triggerEvent.kind=player_utterance时speechAct不能是action，即使原话描述“我去看看”，也只是人物听见的一句话。',
        '先结合triggerEvent与visibleEvents判断这句话在当前上下文中的交际功能speechAct：question,request,proposal,action,statement,acknowledgement,emotion,unclear。不要按句子长短、是否点名或是否带问号机械分类；省略主语的短句也可能承接上一条公开事件。若承接前文，continuationEventId返回被承接的既有事件ID，否则为null。',
        'responseNeed只能是required,optional,none。question或request必须为required；required必须选择primary。triggerEvent.kind=player_action时responseNeed只能是optional或required，player_action不得使用任何silenceReason，turns必须至少包含一名primary来承载可见行动结果。只有player_utterance在确实无人能答、社交上无需回应或有意义的现场沉默时才可无人回应；此时silenceReason只能是no_available_actor_can_answer,no_social_response_warranted,deliberate_scene_silence。有人回应时silenceReason必须为null。',
        '只能从candidates选择0至2人，最多一个primary和一个interjector。明确被叫到的人通常回应，但不是强制；承接前文时优先recentInterlocutor，否则考虑sceneLead。只有更紧迫的保护、权责、专长、情绪或连续性义务才选择interjector；它表示可自然参与的优先反应者，可以保持沉默，也不锁定screenplay中的开口顺序。',
        '玩家向在场人物提出明确、可回答的问题时，通常把该人物列为primary；不能因为场景目标可以继续推进就跳过回答，也不能用推进剧情代替回答。',
        '根据公开角色、质性态度、活动意图、reactionTraits及现场原话判断。不要假设候选人的秘密知识。',
        '同一句话不要求人人回应；只有player_utterance的responseNeed=none并且silenceReason成立时返回空turns。显式player_action绝不返回空turns。',
        'sceneContinuation只控制本轮回应后的节奏，不表示剧情目标的重要性。具体问题、请求或需要澄清的表达通常使用hold；只有回应本身会自然触发即时行动或后果时使用may；玩家明确交回主动权或确实无需专门回应时才使用continue。不得仅因sceneObjective仍未完成选择may或continue。它不决定任何历史结果。',
        'reason只能是addressed,recent_exchange,protective_reaction,authority_duty,expertise,emotional_pressure,continuity_obligation。',
        '只返回JSON字段speechAct,responseNeed,sceneContinuation,continuationEventId,silenceReason,turns；turns每项只有actorId,role,reason。有人回应时silenceReason为null；无人回应时必须给出silenceReason。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function arbitrationResponse(request: AiSceneArbitrationRequest, content: Record<string, unknown>) {
  const sceneContinuation =
    content.sceneContinuation ??
    (content.responseNeed === 'required'
      ? 'hold'
      : content.responseNeed === 'none'
        ? 'continue'
        : 'may');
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

function validateWorldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  return assertAiWorldEvolutionResponseMatchesRequest(
    request,
    parseAiWorldEvolutionResponse(worldResponse(request, content)),
  );
}

async function arbitrateScene(
  config: DeepSeekConfig,
  request: AiSceneArbitrationRequest,
  signal: AbortSignal,
) {
  const messages = arbitrationMessages(request);
  const initialCapture = providerFailureCaptureContext(request.requestId, 'arbitration', 'initial');
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal, initialCapture);
  let result;
  try {
    result = arbitrationResponse(request, content);
  } catch (error) {
    captureContractFailure(config, initialCapture, content, error);
    const validContinuationEventIds = request.visibleEvents
      .map((event) => event.eventId)
      .filter((eventId) => eventId !== request.triggerEvent.eventId);
    const continuationInstruction = `continuationEventId只能是null${
      validContinuationEventIds.length === 0
        ? ''
        : `或以下既有可见事件ID之一：${validContinuationEventIds.join(',')}`
    }，不能引用triggerEvent自身或自行编造事件ID。`;
    const repairCapture = providerFailureCaptureContext(
      request.requestId,
      'arbitration',
      'contract_repair',
    );
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: `上一个仲裁未通过本地契约校验：${safeContractIssue(error)}。${
            request.triggerEvent.kind === 'player_action'
              ? '这是显式player_action：speechAct必须为action，responseNeed只能是optional或required，silenceReason必须为null，并至少选择一名primary来承载可见行动结果。'
              : ''
          }${continuationInstruction}重新阅读triggerEvent与visibleEvents，修正交际功能、回应必要性、现场继续意图、承接事件、沉默依据、候选人、数量、角色、次序或理由，重新返回完整JSON。`,
        },
      ],
      signal,
      repairCapture,
    );
    try {
      return arbitrationResponse(request, repaired);
    } catch (finalError) {
      captureContractFailure(config, repairCapture, repaired, finalError);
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
  const initialCapture = providerFailureCaptureContext(request.requestId, 'world', 'initial');
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal, initialCapture);
  try {
    return validateWorldResponse(request, content);
  } catch (error) {
    captureContractFailure(config, initialCapture, content, error);
    const repairCapture = providerFailureCaptureContext(
      request.requestId,
      'world',
      'contract_repair',
    );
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
      repairCapture,
    );
    try {
      return validateWorldResponse(request, repaired);
    } catch (finalError) {
      captureContractFailure(config, repairCapture, repaired, finalError);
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
