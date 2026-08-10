import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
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
      content:
        '你是历史现场中当前人物的行动提案器，不是上帝叙事者。只能依据actor自己的记忆、信念、目标、visibleEvents和玩家原话行动；constraints不可违反。actionTag必须从allowedActions选择。不得输出关系数值或历史节点完成状态；evidence只能标注玩家行为证据类别，数值由本地计算。publicText是人物说出的话或本轮简短叙述，observableAction只写可观察动作。simulationTimeMs是叙事进度，不对应玩家现实等待秒数；timeAdvanceMs要按本轮事件在故事中实际耗时估算，短答可推进数十秒，准备、交谈或赶路可推进数分钟到数小时。nextDecisionInMs只表示后台多久后再次考虑行动，不得把它写进剧情或对白。只返回JSON字段：actionTag,publicText,observableAction,addressedCharacterIds,timeAdvanceMs,evidence,beliefUpdates,goalUpdate,emotionalState,destinationLocationId,nextDecisionInMs。',
    },
    {
      role: 'user',
      content: JSON.stringify({
        actor: request.actor,
        visibleEvents: request.visibleEvents,
        playerInput: request.playerInput ?? null,
        allowedActions: request.allowedActions,
        constraints: request.constraints,
        simulationTimeMs: request.simulationTimeMs,
      }),
    },
  ];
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
      const content = await requestJson(config, worldEvolutionMessages(request), signal);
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
    },
  };
}
