import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  type CampaignSceneHookDefinition,
  type HistoryAttractorDefinition,
} from '@longzhong/chapter-content';
import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionRequest,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type CharacterId,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { interactionAfterProposal } from '../world/proposal-interaction';
import {
  updateCharactersAfterProposal,
  validateStructuredTransitions,
} from '../world/proposal-continuity';
import { buildContinuityCreationIds } from '../world/world-request-capabilities';
import {
  buildAiWorldActorContext,
  buildAiWorldPresentCharacters,
  requiredAiWorldSceneSpeakerIds,
  relevantWorldEvents,
  selectAiWorldSupportingCharacters,
} from '../world/world-request-context';
import { campaignActions } from './campaign-ai-actions';
import { validateCampaignAuthority } from './campaign-ai-authority';
import { campaignPlayerInactivityCount } from './campaign-autonomy';
import {
  campaignDialogueAudience,
  currentCampaignHook,
  nextCampaignMilestone,
} from './campaign-ai-context';
import { campaignHookHasPlayerResolution } from './campaign-hook-progress';
import { campaignAfterSuccessfulHook, campaignMilestoneForResponse } from './campaign-ai-outcome';
export { currentCampaignHook, nextCampaignMilestone } from './campaign-ai-context';

function turnMode(state: WorldState, actorId: CharacterId, playerInput?: string) {
  const turn = state.activeInteraction?.plannedTurns.find(
    (item) =>
      item.actorId === actorId && !state.activeInteraction?.completedActorIds.includes(actorId),
  );
  if (turn?.role === 'interjector') return 'observer_reaction' as const;
  if (turn?.role === 'followup') return 'npc_reply' as const;
  if (turn?.role === 'scene_lead') return 'story_advance' as const;
  if (playerInput !== undefined || turn?.role === 'primary') return 'player_reply' as const;
  return 'story_advance' as const;
}

function responseExpectation(state: WorldState, actorId: CharacterId) {
  const turn = state.activeInteraction?.plannedTurns.find((item) => item.actorId === actorId);
  if (turn?.role === 'scene_lead' || state.activeInteraction === null) return 'none' as const;
  if (turn?.role === 'interjector') return 'optional' as const;
  if (turn?.role === 'followup') return 'required' as const;
  return state.activeInteraction.responseNeed;
}

function currentAttractorContext(state: WorldState) {
  const definition = nextCampaignMilestone(state);
  if (definition === null || definition.strength === 'free') return null;
  const progress = state.attractors.find((item) => item.attractorId === definition.attractorId);
  if (progress === undefined) return null;
  return {
    attractorId: definition.attractorId,
    strength: definition.strength,
    status: progress.status,
    pressure: progress.pressure,
    label: definition.label,
    bridgeInstruction: definition.bridgeInstruction,
    invariantTags: definition.invariantTags,
  };
}

function actorMayAdvanceAttractor(
  state: WorldState,
  actor: WorldCharacterState,
  current: ReturnType<typeof currentAttractorContext>,
) {
  if (current === null || state.activeInteraction?.sceneContinuation === 'hold') return false;
  const definition = nextCampaignMilestone(state);
  if (definition === null) return false;
  if (definition.ownerCharacterId === actor.characterId) return true;
  const ownerAvailable = state.characterStates.some(
    (item) =>
      item.characterId === definition.ownerCharacterId &&
      item.present &&
      item.locationId === state.playerState.locationId,
  );
  return !ownerAvailable;
}

function effects(mode: ReturnType<typeof turnMode>) {
  if (mode === 'observer_reaction') return ['trust_evidence', 'belief', 'intention', 'attitude'];
  if (mode === 'npc_reply') return ['belief', 'intention', 'attitude'];
  if (mode === 'player_reply') {
    return ['trust_evidence', 'belief', 'intention', 'commitment', 'matter', 'attitude'];
  }
  return [];
}

function playerOwnedInactivityConstraints(
  hook: CampaignSceneHookDefinition | null,
  inactivityCount: number,
): readonly string[] {
  if (hook?.participation !== 'player_owned') return [];
  if (inactivityCount === 0) {
    return [
      '这是玩家所有现场：在玩家贡献证据被接受且没有出现公开不活动前，自主回合只能建立冲突、回应或把现场停在清楚的玩家介入点，不得替玩家完成、默认拒绝、默认沉默或收束该钩子；证据接受后可以用一个独立可见节拍呈现后果。',
    ];
  }
  return [
    'visibleEvents已经记录亲卫在当前现场没有及时介入或回应。这只是公开可观察的不活动，不表示同意、拒绝、承诺、失败或任何态度，也不得产生指标、信任或职责证据。人物必须在同一次响应中接管并推进当前冲突到一个新的可见停止点，不得再次声明等待亲卫回答，playerResponseExpectation必须为none。',
    '本轮尽量使用三至五项公共节拍：至多一句人物台词自然承接不活动，随后立即展示一个真实行动及其可见结果。不得逐项复述、重新总结或换写visibleEvents里的已知前提；批准配角可以参与，但不要求开口。',
  ];
}

function campaignConstraints(
  state: WorldState,
  hook: CampaignSceneHookDefinition | null,
  current: ReturnType<typeof currentAttractorContext>,
  presentingPlayerAction: boolean,
) {
  const inactivityCount = campaignPlayerInactivityCount(state, hook);
  const grounding = hook?.grounding;
  const groundingConstraints = (() => {
    if (grounding === undefined) return [];
    const establishedIds = new Set(grounding.establishedFacts.map((fact) => fact.factId));
    for (const fact of grounding.establishedFacts) {
      if (state.facts[fact.factId] !== true) {
        throw new TypeError(`Campaign grounding fact is not established: ${fact.factId}`);
      }
    }
    for (const inference of grounding.supportedInferences) {
      if (inference.basisFactIds.some((factId) => !establishedIds.has(factId))) {
        throw new TypeError(
          `Campaign grounding inference has an unavailable basis: ${inference.inferenceId}`,
        );
      }
      if (
        inference.supportedWhenFactId !== undefined &&
        state.facts[inference.supportedWhenFactId] !== true
      ) {
        throw new TypeError(
          `Campaign grounding inference is not supported: ${inference.inferenceId}`,
        );
      }
    }
    return [
      '封闭观察边界：下列ID绑定事实是当前现场已经建立的具体观察。除非visibleEvents已经记录新的真实观察、行动结果或事件，不得新增具体观察事实；可以基于已建立事实与专业通识提出待验证的推断或验证办法。',
      `已建立事实：${grounding.establishedFacts
        .map((fact) => `[${fact.factId}] ${fact.summary}`)
        .join(' ')}`,
      `已支持推断（推断不是新增观察）：${grounding.supportedInferences
        .map(
          (inference) =>
            `[${inference.inferenceId};依据=${inference.basisFactIds.join(',')}] ${inference.summary}`,
        )
        .join(' ')}`,
      `仍未确定：${grounding.unresolvedQuestions.join(' ')}`,
    ];
  })();
  return [
    '玩家没有预设路线或标准答案；只回应其实际表达与现场可见行动。',
    '不得使用reader_interlude中的内容；visibleEvents未出现的私谈对当前人物未知。',
    `当前冲突：${hook?.tension ?? '世界继续依照当前事实演化'}。权限边界：${hook?.authorityBoundary ?? '不得替玩家虚构行动'}。`,
    '玩家直接提问时，只回答当前问题所需的层次；若人物确实不知道，明确说明未知部分与还需什么条件，不得重述现场前提、转向他人总结或为继续讲解而补造线索。',
    '指标、职责评定与个人传记由独立证据验证和本地规则处理，当前响应不得写入这些状态。',
    '只有人物明确把现场停在等待亲卫回答时，才声明playerResponseExpectation=requested；若这是当前职责中必须立刻完成的答复或行动，才声明duty_required；其余一律声明none。',
    ...(presentingPlayerAction
      ? [
          '本轮专门呈现亲卫已经选择的player_action。必须选择playerActionResult，result第一项是stageDirection，写出动作已经开始并形成的具体可感知结果、受阻原因或当前能完成的部分；这项旁白属于亲卫行动结果，不属于actor的行动。',
          '不得把player_action改写成亲卫说出口的话，也不得让任何人物先问“你在做什么、看什么、核验什么”。若输入较宽，承接最近公开委托和当前地点，只执行无需擅自补定方向、对象或结论的安全可见部分；人物台词只能出现在行动结果之后，并且只能回应已经展示的结果。',
          '本轮只完成玩家行动反馈，不得同时移动场景、解决历史吸引子、替亲卫下结论或把互动钩子直接标为完成。',
        ]
      : []),
    ...playerOwnedInactivityConstraints(hook, inactivityCount),
    ...(hook?.premise?.length
      ? [`现场背景（不是逐轮复述清单，只在本轮意图需要时取用）：${hook.premise.join(' ')}`]
      : []),
    ...groundingConstraints,
    ...(current === null
      ? []
      : [
          `当前单链吸引子是“${current.label}”（${current.strength}/${current.status}）。它只提供历史牵引，不是固定台词或唯一动作；只有选择专用推进动作，或成功解决显式映射该节点的钩子，并在worldActionResult中完整形成可见结果时，本地才会提交推进。`,
          `桥接要求：${current.bridgeInstruction}。不可破坏：${current.invariantTags.join('、')}。`,
        ]),
  ];
}

function campaignReplyToEvent(state: WorldState) {
  if (state.activeInteraction === null) return null;
  const event = state.eventLog.find(
    (item) => item.eventId === state.activeInteraction?.triggerEventId,
  );
  return event === undefined
    ? null
    : { eventId: event.eventId, actorId: event.actorId, kind: event.kind, beats: event.beats };
}

function campaignInteractionContext(state: WorldState, actorId: CharacterId) {
  if (state.activeInteraction === null) return null;
  const turn = state.activeInteraction.plannedTurns.find((item) => item.actorId === actorId);
  return {
    interactionId: state.activeInteraction.interactionId,
    rootEventId: state.activeInteraction.triggerEventId,
    role: turn?.role ?? ('primary' as const),
    reason: turn?.reason ?? ('addressed' as const),
    obligationId: null,
    obligationKind: null,
  };
}

function campaignSupportingActors(
  state: WorldState,
  actor: WorldCharacterState,
  presentingPlayerAction: boolean,
) {
  const selectedCharacters = selectAiWorldSupportingCharacters(state, actor);
  const compactAutonomy =
    state.activeInteraction === null && campaignPlayerInactivityCount(state) > 0;
  const characters = compactAutonomy ? selectedCharacters.slice(0, 1) : selectedCharacters;
  return {
    characters,
    contexts: characters.map((supportingActor) => {
      const allowedEffects = presentingPlayerAction
        ? []
        : effects(turnMode(state, supportingActor.characterId));
      return {
        actor: buildAiWorldActorContext(state, supportingActor),
        interaction: campaignInteractionContext(state, supportingActor.characterId),
        allowedEffects,
        continuityCreationIds: buildContinuityCreationIds(
          supportingActor,
          state.revision + 1,
          allowedEffects,
        ),
      };
    }),
  };
}

function pendingPlayerAction(state: WorldState): boolean {
  return (
    state.activeInteraction?.playerActionRequested === true &&
    state.activeInteraction.completedActorIds.length === 0
  );
}

function presentCampaignActor(state: WorldState, actorId: CharacterId): WorldCharacterState {
  const actor = state.characterStates.find(
    (item) =>
      item.characterId === actorId &&
      item.present &&
      item.locationId === state.playerState.locationId,
  );
  if (actor === undefined) throw new Error('World actor is not present');
  return actor;
}

export function buildCampaignWorldEvolutionRequest(
  state: WorldState,
  requestId: string,
  actorIdInput: CharacterId | string,
  playerInput?: string,
): AiWorldEvolutionRequest {
  const actorId = stableId.character(actorIdInput);
  const actor = presentCampaignActor(state, actorId);
  const playerActionRequested = pendingPlayerAction(state);
  const mode = turnMode(state, actorId, playerInput);
  const expectation = responseExpectation(state, actorId);
  const allowedEffects = playerActionRequested ? [] : effects(mode);
  const hook = currentCampaignHook(state);
  const currentAttractor = currentAttractorContext(state);
  const mayAdvanceAttractor = actorMayAdvanceAttractor(state, actor, currentAttractor);
  const inactivityCount = campaignPlayerInactivityCount(state, hook);
  const supporting = campaignSupportingActors(state, actor, playerActionRequested);
  const visibleEvents = relevantWorldEvents(state, actor);
  const canCompletePlayerOwned =
    (mode === 'player_reply' || mode === 'story_advance') &&
    state.activeInteraction?.sceneContinuation !== 'hold' &&
    hook?.participation === 'player_owned' &&
    (campaignHookHasPlayerResolution(state, hook) || inactivityCount >= 1);
  const actions = campaignActions(
    expectation !== 'none',
    mode === 'story_advance',
    canCompletePlayerOwned,
    hook,
    currentAttractor,
    mayAdvanceAttractor,
    playerActionRequested,
  );
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    simulationTimeMs: state.simulationTimeMs,
    turnMode: mode,
    sceneContinuation: state.activeInteraction?.sceneContinuation ?? 'continue',
    interaction: campaignInteractionContext(state, actorId),
    followup: {
      eligibleCharacterIds: [],
      alreadyScheduledCharacterIds:
        state.activeInteraction?.plannedTurns.map((item) => item.actorId) ?? [],
      maxNewResponses: 0,
    },
    actor: buildAiWorldActorContext(state, actor),
    supportingActors: supporting.contexts,
    requiredSceneSpeakerIds: requiredAiWorldSceneSpeakerIds(
      state,
      actor.characterId,
      supporting.characters.map((character) => character.characterId),
    ),
    presentCharacters: buildAiWorldPresentCharacters(state, actor),
    encounterableCharacters: [],
    visibleEvents: visibleEvents.map((event) => ({
      eventId: event.eventId,
      actorId: event.actorId,
      kind: event.kind,
      beats: event.beats,
    })),
    replyToEvent: campaignReplyToEvent(state),
    responseExpectation: expectation,
    currentAttractor,
    mayAdvanceAttractor,
    allowedActions: actions,
    allowedEffects,
    continuityCreationIds: buildContinuityCreationIds(actor, state.revision + 1, allowedEffects),
    constraints: campaignConstraints(state, hook, currentAttractor, playerActionRequested),
    ...(playerInput === undefined ? {} : { playerInput }),
    repairOfRequestId: null,
  });
}

function validateAudience(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
) {
  const addressed = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? beat.addressedCharacterIds : [],
  );
  for (const characterId of addressed) {
    if (characterId === 'player') continue;
    const character = state.characterStates.find((item) => item.characterId === characterId);
    if (
      character === undefined ||
      !character.present ||
      character.locationId !== actor.locationId
    ) {
      throw new TypeError('World proposal addresses an unavailable character');
    }
  }
}

function updateAttractors(
  state: WorldState,
  milestone: HistoryAttractorDefinition | null,
  eventId: ReturnType<typeof stableId.domainEvent>,
  occurredAtMs: number,
) {
  const current = nextCampaignMilestone(state);
  return state.attractors.map((item) => {
    if (milestone !== null && item.attractorId === milestone.attractorId) {
      return { ...item, status: 'satisfied' as const, pressure: 100, satisfiedByEventId: eventId };
    }
    if (milestone !== null || current === null || item.attractorId !== current.attractorId) {
      return item;
    }
    const elapsed = Math.max(0, occurredAtMs - state.campaign.actStartedAtMs);
    const pressure =
      elapsed <= current.targetTimeMs
        ? 0
        : elapsed >= current.latestTimeMs
          ? 100
          : Math.round(
              ((elapsed - current.targetTimeMs) / (current.latestTimeMs - current.targetTimeMs)) *
                100,
            );
    return {
      ...item,
      pressure,
      status: pressure === 100 ? ('bridging' as const) : ('pending' as const),
    };
  });
}

export function applyCampaignWorldProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.revision !== request.worldRevision)
    throw new TypeError('World request revision is stale');
  assertAiWorldEvolutionResponseMatchesRequest(request, response);
  const actor = state.characterStates.find(
    (item) => item.characterId === request.actor.characterId && item.present,
  );
  if (actor === undefined) throw new TypeError('World proposal actor is not present');
  validateCampaignAuthority(state, request, response);
  validateStructuredTransitions(state, actor, request, response);
  validateAudience(state, actor, response);
  if (response.responseRequiredFromCharacterIds.length > 0) {
    throw new TypeError('Campaign scene cannot create an unplanned followup');
  }
  const milestone = campaignMilestoneForResponse(state, request, response);
  const eventId = stableId.domainEvent(`event.world.${state.revision + 1}`);
  const revision = state.revision + 1;
  const occurredAtMs = Math.max(
    state.simulationTimeMs + response.timeAdvanceMs,
    milestone?.earliestTimeMs ?? 0,
  );
  const hasDialogue = response.beats.some((beat) => beat.kind === 'dialogue');
  const event = {
    eventId,
    revision,
    occurredAtMs,
    kind:
      milestone !== null
        ? ('history_anchor' as const)
        : !hasDialogue
          ? ('npc_action' as const)
          : ('npc_utterance' as const),
    visibility: 'character_experience' as const,
    actorId: actor.characterId,
    audienceCharacterIds: campaignDialogueAudience(response.beats),
    actionTag: response.actionTag,
    beats: response.beats,
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: state.activeInteraction?.interactionId ?? null,
    rootEventId: state.activeInteraction?.triggerEventId ?? null,
    turnRole:
      milestone !== null
        ? ('scene_action' as const)
        : request.turnMode === 'observer_reaction'
          ? ('observer_reaction' as const)
          : request.turnMode === 'player_reply'
            ? ('primary_response' as const)
            : ('autonomous' as const),
  };
  return parseWorldState({
    ...state,
    revision,
    simulationTimeMs: occurredAtMs,
    characterStates: updateCharactersAfterProposal(
      state.characterStates,
      actor,
      response,
      eventId,
      revision,
      occurredAtMs,
    ),
    attractors: updateAttractors(state, milestone, eventId, occurredAtMs),
    eventLog: [...state.eventLog, event],
    activeInteraction: interactionAfterProposal(state, request, response),
    campaign: campaignAfterSuccessfulHook(state, response),
  });
}

export function nextCampaignOpenSceneActor(state: WorldState): CharacterId | null {
  if (
    state.paused ||
    state.activeInteraction !== null ||
    state.campaign.actSummaries.some((item) => item.actId === state.actId)
  ) {
    return null;
  }
  const hookOwnerId = currentCampaignHook(state)?.ownerCharacterId;
  const hookOwner = state.characterStates.find(
    (character) =>
      character.characterId === hookOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (hookOwner !== undefined) return hookOwner.characterId;
  const milestoneOwnerId = nextCampaignMilestone(state)?.ownerCharacterId;
  const milestoneOwner = state.characterStates.find(
    (character) =>
      character.characterId === milestoneOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (milestoneOwner !== undefined) return milestoneOwner.characterId;
  const actOwnerId = SIX_ACT_CAMPAIGN_DEFINITIONS.find(
    (definition) => definition.actId === state.actId,
  )?.publicEvaluationOwnerId;
  const actor = state.characterStates.find(
    (character) =>
      character.characterId === actOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (actor !== undefined) return actor.characterId;
  return (
    state.characterStates.find(
      (character) => character.present && character.locationId === state.playerState.locationId,
    )?.characterId ?? null
  );
}
