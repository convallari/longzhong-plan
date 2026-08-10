import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
  type AiDialogueRequest,
  type AiInteractionCandidateRequest,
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
  const maxTokens = options.maxTokens ?? 256;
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
  if (!Array.isArray(choices) || choices.length < 1)
    throw new TypeError('DeepSeek response is empty');
  const first = choices[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    throw new TypeError('DeepSeek response choice is invalid');
  }
  const message = (first as Record<string, unknown>).message;
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    throw new TypeError('DeepSeek response message is invalid');
  }
  const content = (message as Record<string, unknown>).content;
  if (typeof content !== 'string' || content.length < 2 || content.length > 8_192) {
    throw new TypeError('DeepSeek response content is invalid');
  }
  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('DeepSeek JSON content must be an object');
  }
  return parsed as Record<string, unknown>;
}

function continuityPayload(request: AiDialogueRequest | AiInteractionCandidateRequest) {
  return {
    currentFacts: request.visibleFacts.map(({ statement, disclosure }) => ({
      statement,
      disclosure,
    })),
    speaker: request.speakerContext,
  };
}

function classificationMessages(request: AiInteractionCandidateRequest) {
  return [
    {
      role: 'system',
      content:
        '你是历史角色互动的意图分类器。只能从允许候选中选择，不续写对白，不推断规则效果。若无法可靠对应，candidateId返回null。只返回JSON：{"candidateId":null,"confidence":"low"}。confidence只能是low、medium、high。',
    },
    {
      role: 'user',
      content: JSON.stringify({
        playerText: request.playerText,
        allowedCandidates: request.allowedCandidates,
        continuity: continuityPayload(request),
      }),
    },
  ];
}

function dialogueMessages(request: AiDialogueRequest) {
  const turnConstraint =
    request.turnKind === 'ambient_idle'
      ? '这是玩家暂时没有回应时的现场回合。可以让人物等待、观察或自然追问，但不得声称玩家已经说话、替玩家选择、完成行动或推进历史。'
      : '这是玩家已经由本地规则确认并保存的行动后的现场回合，只回应已确认内容。';
  return [
    {
      role: 'system',
      content: `你正在扮演一个历史人物，生成一个很短的现场回合。${turnConstraint}人物记忆、已知事实和未决事项是连续性真值；不得知道其外的事实，不得把玩家自述当成已证实未来，不得决定任务效果、关系数值、胜负、历史节点、场景推进或存档。text只写人物此刻说出的一句回应；observableReaction只写玩家能直接看见的神态、姿态或动作，不写内心；transitionText可写不改变事实的短现场余韵，不需要时返回null。遵守persona与speechStyle。只返回JSON：{"text":"","emotion":"neutral","citedFactIds":[],"observableReaction":"","transitionText":null}。emotion只能是neutral、warm、firm、concerned、surprised；citedFactIds只能引用currentFacts中实际使用的factId。`,
    },
    {
      role: 'user',
      content: JSON.stringify({
        turnKind: request.turnKind,
        candidateId: request.candidateId,
        playerText: request.playerText ?? null,
        maxCharacters: request.maxCharacters,
        currentFacts: request.visibleFacts,
        speakerContext: request.speakerContext,
      }),
    },
  ];
}

function worldEvolutionMessages(request: AiWorldEvolutionRequest) {
  return [
    {
      role: 'system',
      content: [
        '你是历史现场中当前人物的行动提案器，不是上帝叙事者。只能依据actor自己的记忆、信念、目标、visibleEvents和玩家原话行动；constraints不可违反。',
        'actionTag必须从allowedActions选择。destinationLocationId必须与所选actionTag绑定：该动作的allowedLocationIds为空时必须返回null，只有所选动作明确列出目的地时才能返回其ID。选择move时，publicText与observableAction必须依据动作description明确写出实际目的地名称和抵达进展，不能只说“往隆中方向去”。',
        '选择advance-story时必须一次完成动作description中的完整剧情桥接并建立所写的下一现场；destinationLocationId仍返回null，由本地根据已验证的剧情进度更新状态。不得把桥接拆成多轮赶路。',
        '不得输出关系数值或历史节点完成状态。evidence只能是[]或{"kind":"considered_expression","summary":"..."}形状的对象数组，kind只能为kept_promise、accurate_report、overreach、deception、repair、considered_expression；不得使用type或其他字段。',
        'beliefUpdates只能是[]或{"beliefId":"belief.stable-id","proposition":"...","confidence":50,"evidenceKind":"supports"}形状的对象数组，evidenceKind只能为supports或contradicts。没有真实证据或信念变化时返回空数组，不得编造。',
        'addressedCharacterIds不得包含player，玩家不是NPC角色ID；当前请求没有给出可定向的完整NPC名单，因此必须返回[]。除选择advance-story并按action.description建立指定下一现场外，actor.locationId是唯一当前地点，不得描写visibleEvents中尚未出现的草庐、院门或其他场所。',
        'latestPlayerEvent若非null，其actorId固定为player，exactText是玩家本人刚说的不可改写原话。不得转述、润色或替玩家续写，也不得把其中的话、笑、询问或行动归因给刘备、兄长、actor或任何其他人；回应玩家时用“你”。',
        '当latestPlayerEvent为null时，玩家没有说话、同意、承诺或采取行动；“继续现场”只是界面节奏控制，不得写成“好，你既有心”“既然你愿意”等对玩家虚构回应。',
        'publicText是人物说出的话或本轮简短叙述，observableAction只写可观察动作。simulationTimeMs是叙事进度，不对应玩家现实等待秒数；timeAdvanceMs按故事内实际耗时估算。nextDecisionInMs只表示人物下一次行动在叙事上需要多少间隔，本地会在玩家主动继续时推进，不得把它写进剧情、对白或理解为玩家现实等待。',
        '只返回JSON字段：actionTag,publicText,observableAction,addressedCharacterIds,timeAdvanceMs,evidence,beliefUpdates,goalUpdate,emotionalState,destinationLocationId,nextDecisionInMs。',
      ].join(''),
    },
    {
      role: 'user',
      content: JSON.stringify({
        actor: request.actor,
        visibleEvents: request.visibleEvents,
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
  return assertAiWorldEvolutionResponseMatchesRequest(
    request,
    parseAiWorldEvolutionResponse(worldResponse(request, content)),
  );
}

function safeValidationMessage(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 240) : 'unknown contract error';
}

async function requestJson(
  config: DeepSeekConfig,
  messages: readonly { readonly role: string; readonly content: string }[],
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  const response = await config.fetcher(config.endpoint, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      'content-type': 'application/json',
    },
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
    async classifyInteraction(request, signal) {
      const content = await requestJson(config, classificationMessages(request), signal);
      return {
        contractVersion: AI_INTERACTION_CONTRACT_VERSION,
        requestId: request.requestId,
        candidateId: content.candidateId ?? null,
        confidence: content.confidence,
      };
    },
    async generateDialogue(request, signal) {
      const content = await requestJson(config, dialogueMessages(request), signal);
      return {
        contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
        requestId: request.requestId,
        line: {
          speakerId: request.speakerId,
          text: content.text,
          emotion: content.emotion,
          citedFactIds: content.citedFactIds,
        },
        observableReaction: content.observableReaction,
        transitionText: content.transitionText,
      };
    },
    async evolveWorld(request, signal) {
      const messages = worldEvolutionMessages(request);
      const content = await requestJson(config, messages, signal);
      try {
        return validateWorldResponse(request, content);
      } catch (error) {
        const repaired = await requestJson(
          config,
          [
            ...messages,
            { role: 'assistant', content: JSON.stringify(content) },
            {
              role: 'user',
              content: `上一个提案未通过本地契约校验：${safeValidationMessage(error)}。只修正非法字段，保持当前人物、玩家原话和现场连续性，重新返回完整JSON。`,
            },
          ],
          signal,
        );
        return validateWorldResponse(request, repaired);
      }
    },
  };
}
