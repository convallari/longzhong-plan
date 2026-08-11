import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
  type AiWorldEvolutionRequest,
} from '@longzhong/contracts';

import type { AiGatewayProvider } from './types';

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
  const maxTokens = options.maxTokens ?? 512;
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
  const storyAdvance = request.allowedActions.some(
    (action) => action.actionTag === 'world-action.act3.advance-story',
  );
  const turnMode =
    request.playerInput !== undefined
      ? 'player_reply'
      : storyAdvance
        ? 'story_advance'
        : 'autonomous_action';
  const lastActorEvent = [...request.visibleEvents]
    .reverse()
    .find((event) => event.actorId === request.actor.characterId);
  return [
    {
      role: 'system',
      content: [
        '你是历史现场中当前人物的行动提案器，不是上帝叙事者。',
        '1. 只能依据actor自己的记忆、信念、目标、visibleEvents和玩家原话行动；constraints不可违反。',
        '2. actionTag必须从allowedActions选择。destinationLocationId只能取所选动作allowedLocationIds中的值；列表为空时必须返回null。',
        '3. turnMode=story_advance时，本轮没有新玩家发言：不得回应旧玩家输入，不得重讲已有动机、决定、准备或上一轮台词；直接完成唯一剧情桥接，一次抵达action.description要求的有意义现场。',
        '3.1. requiredOutcome非空时，它是本轮必须在publicText与observableAction中真实、可见地完成的最低结果；不能只询问、准备、打算或停在结果之前。',
        '4. latestPlayerEvent.exactText是玩家原话，不得改写、润色、续写或归因给其他人物。latestPlayerEvent为null时，玩家没有说话、同意、承诺或行动。',
        '5. 不得复述visibleEvents中已经说过的计划或动作，也不得用近义句重复上一轮。新回合必须针对最新变化作出新的、必要的回应。',
        '6. 玩家只说笑声、语气词或含义不明的短句时，只能自然地注意、简短询问或顺势回应；不得替玩家虚构理由、态度、承诺、职责或已经完成的行动，也不得因此产生evidence或beliefUpdates。',
        '7. 玩家角色是刘备帐下没有留名的亲卫，不是刘备的兄弟或朋友。对白按身份保持距离；叙述只能称“你”或“亲卫”，绝不能出现“玩家”这个开发词。',
        '8. 每次只生成当前actor的一个连续回合。人物说话时，publicText只写说出口的话，不夹括号动作、舞台提示或说话人标签；observableAction只写你可观察的动作，不写内心。',
        '9. 不得输出关系数值或历史节点完成状态。evidence与beliefUpdates必须有本轮真实依据；没有变化时返回空数组。addressedCharacterIds不得包含player。',
        '10. simulationTimeMs和nextDecisionInMs是叙事进度，不对应现实等待时间，也不得写入剧情。',
        '只返回JSON字段：actionTag,publicText,observableAction,addressedCharacterIds,timeAdvanceMs,evidence,beliefUpdates,goalUpdate,emotionalState,destinationLocationId,nextDecisionInMs。',
      ].join('\n'),
    },
    {
      role: 'user',
      content: JSON.stringify({
        turnMode,
        playerRole: '刘备帐下没有留名的亲卫',
        requiredOutcome:
          request.allowedActions.length === 1 ? request.allowedActions[0]!.description : null,
        actor: request.actor,
        visibleEvents: request.visibleEvents,
        lastActorEvent: lastActorEvent ?? null,
        latestPlayerEvent:
          request.playerInput === undefined
            ? null
            : { actorId: 'player', exactText: request.playerInput },
        allowedActions: request.allowedActions,
        constraints: request.constraints,
        simulationTimeMs: request.simulationTimeMs,
      }),
    },
  ];
}

function worldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: content.actionTag,
    publicText: content.publicText,
    observableAction: content.observableAction,
    addressedCharacterIds: content.addressedCharacterIds,
    timeAdvanceMs: content.timeAdvanceMs,
    evidence: content.evidence,
    beliefUpdates: content.beliefUpdates,
    goalUpdate: content.goalUpdate,
    emotionalState: content.emotionalState,
    destinationLocationId: content.destinationLocationId,
    nextDecisionInMs: content.nextDecisionInMs,
  };
}

function validateWorldResponse(request: AiWorldEvolutionRequest, content: Record<string, unknown>) {
  const response = assertAiWorldEvolutionResponseMatchesRequest(
    request,
    parseAiWorldEvolutionResponse(worldResponse(request, content)),
  );
  if (
    response.publicText.includes('玩家') ||
    (response.observableAction?.includes('玩家') ?? false)
  ) {
    throw new TypeError('World proposal must not use 玩家 as an in-world label');
  }
  return response;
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
      temperature: 0.45,
      max_tokens: config.maxTokens,
      response_format: { type: 'json_object' },
      thinking: { type: 'disabled' },
      stream: false,
    }),
    signal,
  });
  if (!response.ok) throw new Error(`DeepSeek provider returned ${response.status}`);
  return parseContent(await response.json());
}

export function createDeepSeekProvider(options: DeepSeekProviderOptions): AiGatewayProvider {
  const config = parseOptions(options);
  return {
    async evolveWorld(request, signal) {
      const messages = worldMessages(request);
      const content = await requestJson(config, messages, signal);
      try {
        return validateWorldResponse(request, content);
      } catch (error) {
        const feedback = error instanceof Error ? error.message.slice(0, 240) : 'contract error';
        const repaired = await requestJson(
          config,
          [
            ...messages,
            { role: 'assistant', content: JSON.stringify(content) },
            {
              role: 'user',
              content: `上一个提案未通过本地契约校验：${feedback}。只修正非法字段，保持当前人物、玩家原话和现场连续性，重新返回完整JSON。`,
            },
          ],
          signal,
        );
        return validateWorldResponse(request, repaired);
      }
    },
  };
}
