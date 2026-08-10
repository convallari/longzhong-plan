import {
  AI_DIALOGUE_CONTRACT_VERSION,
  AI_INTERACTION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiDialogueRequest,
  parseAiDialogueResponse,
  parseAiInteractionCandidateRequest,
  parseAiInteractionCandidateResponse,
  parseAiWorldEvolutionRequest,
  parseAiWorldEvolutionResponse,
  type AiDialogueRequest,
  type AiDialogueStreamEvent,
  type AiInteractionCandidateRequest,
  type AiInteractionCandidateResponse,
  type AiPort,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type InteractionCandidateId,
  type WorldAiPort,
} from '@longzhong/contracts';

function ensureActive(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

function desiredCandidate(text: string): string | null {
  const normalized = text.replaceAll(/\s/g, '');
  if (normalized.match(/后世|未来|穿越|很久以后/u)) {
    return 'interaction-candidate.zhangfei.claim-future-origin';
  }
  if (normalized.match(/为什么|为何|值得|何必/u)) {
    return normalized.match(/第三次|三顾|亲自/u)
      ? 'interaction-candidate.approach.ask-why-third-visit'
      : 'interaction-candidate.zhangfei.ask-worth-waiting';
  }
  if (normalized.match(/马|外围|山口|通路/u)) {
    return 'interaction-candidate.duty.check-horses-perimeter';
  }
  if (normalized.match(/安静|随从|声息|喧哗/u)) {
    return 'interaction-candidate.duty.keep-followers-quiet';
  }
  if (normalized.match(/不探|守位|原地/u)) return 'interaction-candidate.duty.hold-position';
  if (normalized.match(/不知|不敢断|不评|亲见/u)) {
    return 'interaction-candidate.zhangfei.reserve-judgment';
  }
  if (normalized.match(/不必等|别等|不耐/u)) {
    return 'interaction-candidate.zhangfei.echo-impatience';
  }
  if (normalized.match(/主公|吩咐|守令|等候/u)) {
    return 'interaction-candidate.zhangfei.restate-order';
  }
  return null;
}

function candidateFor(request: AiInteractionCandidateRequest): InteractionCandidateId | null {
  const desired = desiredCandidate(request.playerText);
  return (
    request.allowedCandidates.find((candidate) => candidate.candidateId === desired)?.candidateId ??
    null
  );
}

function hasFact(request: AiDialogueRequest, key: string): boolean {
  return request.visibleFacts.some((fact) => fact.key === key);
}

function replyFor(request: AiDialogueRequest): string {
  if (request.turnKind === 'ambient_idle') {
    return request.speakerId === 'liu-bei'
      ? '山路还长，不必急着答；先看清脚下，也别落下队伍。'
      : '俺也去问的是你。想清楚了便直说，莫让沉默替你遮过去。';
  }
  const candidateId = request.candidateId;
  if (candidateId === 'interaction-candidate.zhangfei.claim-future-origin') {
    return '俺只记下你这个怪说法。以后若没有真凭据，便仍只算一句话。';
  }
  if (candidateId === 'interaction-candidate.zhangfei.ask-worth-waiting') {
    return '值不值得，俺也在看。哥哥既选了等，你先说准备把哪件眼前事做稳。';
  }
  if (candidateId === 'interaction-candidate.approach.ask-why-third-visit') {
    return '若连这一程都不肯走，何谈以诚待贤。';
  }
  if (request.speakerId === 'liu-bei') {
    return '你的话我听见了。先把眼前的路看清，走完这一程，再谈后来。';
  }
  if (hasFact(request, 'fact.act4.gate-duty-completed')) {
    return '这件事你已经收住了。俺看的是你肯不肯做，也看你究竟怎样做。';
  }
  if (hasFact(request, 'fact.act4.gate-duty-action')) {
    return '做法俺也去听清了。眼前若有变化，你便照自己说的把它收住。';
  }
  return '话俺听见了。先把眼前的事做稳，再看你是不是说到做到。';
}

function reactionFor(request: AiDialogueRequest): string {
  if (hasFact(request, 'fact.act4.gate-duty-completed')) {
    return '张飞先看了看重新安静下来的随从，又把目光落回你身上。';
  }
  return request.speakerId === 'liu-bei'
    ? '刘备放慢半步，回头看向牵着空鞍的你，神色温和而认真。'
    : '张飞抱起双臂，目光仍停在你身上，像是在掂量这句话。';
}

function transitionFor(request: AiDialogueRequest): string {
  if (hasFact(request, 'fact.act4.gate-duty-completed')) {
    return '草庐外重新安静下来，屋内仍没有人催醒孔明。';
  }
  return request.speakerId === 'liu-bei'
    ? '山路仍向前延伸，队伍的脚步没有停下。'
    : '他朝外侧的人马一抬下巴，等你把话落到行动。';
}

function mockWorldAction(request: AiWorldEvolutionRequest) {
  const hardAction = request.allowedActions.find((action) =>
    action.actionTag.match(/confirm-|write-letter|receive-letter|decide-third/u),
  );
  const moveAction = request.allowedActions.find(
    (action) => action.actionTag === 'world-action.act3.move',
  );
  const waitAction = request.allowedActions.find(
    (action) => action.actionTag === 'world-action.act3.wait',
  );
  const shouldWaitAtCottage =
    request.actor.locationId === 'location.act3.cottage-exterior' &&
    request.sceneId !== 'scene.act3.between-visits' &&
    request.sceneId !== 'scene.act3.return-after-second-visit';
  if (request.playerInput !== undefined) {
    return (
      request.allowedActions.find(
        (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
      ) ?? request.allowedActions[0]!
    );
  }
  return (
    hardAction ??
    (shouldWaitAtCottage ? waitAction : undefined) ??
    moveAction ??
    waitAction ??
    request.allowedActions.at(-1)!
  );
}

function mockWorldDestination(
  request: AiWorldEvolutionRequest,
  action: AiWorldEvolutionRequest['allowedActions'][number],
): string | null {
  if (action.actionTag !== 'world-action.act3.move') return null;
  if (
    request.actor.locationId === 'location.act3.cottage-exterior' &&
    (request.sceneId === 'scene.act3.between-visits' ||
      request.sceneId === 'scene.act3.return-after-second-visit')
  ) {
    return 'location.act3.return-road';
  }
  const route: Readonly<Record<string, string>> = {
    'location.act3.xinye-residence': 'location.act3.longzhong-road',
    'location.act3.longzhong-road': 'location.act3.longzhong-foothill',
    'location.act3.longzhong-foothill': 'location.act3.cottage-exterior',
    'location.act3.return-road': 'location.act3.cottage-exterior',
  };
  const desired = route[request.actor.locationId];
  return (
    action.allowedLocationIds.find((locationId) => locationId === desired) ??
    action.allowedLocationIds[0] ??
    null
  );
}

export class MockAiPort implements AiPort, WorldAiPort {
  async classifyInteraction(
    requestInput: AiInteractionCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiInteractionCandidateResponse> {
    ensureActive(signal);
    const request = parseAiInteractionCandidateRequest(requestInput);
    const candidateId = candidateFor(request);
    return parseAiInteractionCandidateResponse({
      contractVersion: AI_INTERACTION_CONTRACT_VERSION,
      requestId: request.requestId,
      candidateId,
      confidence: candidateId === null ? 'low' : 'high',
    });
  }

  async *streamDialogue(
    requestInput: AiDialogueRequest,
    signal?: AbortSignal,
  ): AsyncIterable<AiDialogueStreamEvent> {
    ensureActive(signal);
    const request = parseAiDialogueRequest(requestInput);
    const text = replyFor(request).slice(0, request.maxCharacters);
    const response = parseAiDialogueResponse({
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      requestId: request.requestId,
      line: {
        speakerId: request.speakerId,
        text,
        emotion: 'firm',
        citedFactIds: [],
      },
      observableReaction: reactionFor(request),
      transitionText: transitionFor(request),
    });
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'start',
      requestId: request.requestId,
    };
    ensureActive(signal);
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'text_delta',
      requestId: request.requestId,
      text,
    };
    ensureActive(signal);
    yield {
      contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
      type: 'complete',
      requestId: request.requestId,
      response,
    };
  }

  async evolveWorld(
    requestInput: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse> {
    ensureActive(signal);
    const request = parseAiWorldEvolutionRequest(requestInput);
    const action = mockWorldAction(request);
    const destinationLocationId = mockWorldDestination(request, action);
    const playerText = request.playerInput;
    return parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag: action.actionTag,
      publicText:
        playerText === undefined
          ? '眼前的人没有等待一条预写指令，而是依照当前目标继续行动。'
          : `“${playerText.slice(0, 80)}”——这句话已经被在场人物听见，他们只按自己所知作出回应。`,
      observableAction:
        destinationLocationId === null
          ? '在场人物看过眼前环境，再作出当前能够执行的动作。'
          : request.actor.characterId === 'liu-bei'
            ? '刘备整顿随行人马，带队向下一处现场行进。'
            : '人物沿当前可达的道路前往下一处现场。',
      addressedCharacterIds: [],
      timeAdvanceMs: 2_000,
      evidence:
        playerText === undefined
          ? []
          : [{ kind: 'considered_expression', summary: '玩家主动表达了当前判断' }],
      beliefUpdates:
        playerText === undefined
          ? []
          : [
              {
                beliefId: `belief.${request.actor.characterId}.player-current-expression`,
                proposition: `玩家刚才表示：“${playerText.slice(0, 120)}”`,
                confidence: 50,
                evidenceKind: 'supports',
              },
            ],
      goalUpdate: null,
      emotionalState: request.actor.emotionalState,
      destinationLocationId,
      nextDecisionInMs: 45_000,
    });
  }
}
