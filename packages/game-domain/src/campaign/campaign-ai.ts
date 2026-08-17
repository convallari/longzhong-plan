import type {
  CampaignSceneOpportunityDefinition,
  HistoryAttractorDefinition,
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
import { CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG, campaignActions } from './campaign-ai-actions';
import {
  campaignDialogueAudience,
  campaignTransitionStatus,
  currentCampaignOpportunity,
  nextCampaignMilestone,
} from './campaign-ai-context';
export { currentCampaignOpportunity, nextCampaignMilestone } from './campaign-ai-context';

const FREE_SCENE_TRUST_EVIDENCE = new Set(['considered_expression', 'overreach', 'deception']);
const OPEN_CONTINUITY_STATUSES = new Set(['active', 'suspended', 'open']);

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
  opportunity: CampaignSceneOpportunityDefinition | null,
) {
  if (current === null || state.activeInteraction?.sceneContinuation === 'hold') return false;
  if (opportunity?.completionAttractorId !== current.attractorId) return false;
  if (opportunity.ownerCharacterId === actor.characterId) return true;
  const definition = nextCampaignMilestone(state);
  if (definition === null) return false;
  const ownerAvailable = state.characterStates.some(
    (item) =>
      item.characterId === definition.ownerCharacterId &&
      item.present &&
      item.locationId === state.playerState.locationId,
  );
  return definition.ownerCharacterId === actor.characterId || !ownerAvailable;
}

function effects(mode: ReturnType<typeof turnMode>) {
  if (mode === 'observer_reaction') return ['trust_evidence', 'belief', 'intention', 'attitude'];
  if (mode === 'npc_reply') return ['belief', 'intention', 'attitude'];
  if (mode === 'player_reply') {
    return ['trust_evidence', 'belief', 'intention', 'commitment', 'matter', 'attitude'];
  }
  return [];
}

function validateCampaignAuthority(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const opportunity = currentCampaignOpportunity(state);
  const issues: string[] = [];
  if (
    action.actionTag === CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG &&
    response.progressionAttractorId !== (opportunity?.completionAttractorId ?? null)
  ) {
    issues.push('current opportunity must complete only its mapped historical attractor');
  }
  if (
    action.actionTag === CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG &&
    opportunity !== null &&
    state.campaign.completedOpportunityIds.includes(opportunity.opportunityId)
  ) {
    issues.push('current opportunity is already completed');
  }
  if (response.knowledgeUpdates.length > 0) issues.push('cannot create character knowledge');
  if (action.completion === 'open') {
    if (response.evidence.some((item) => !FREE_SCENE_TRUST_EVIDENCE.has(item.kind))) {
      issues.push('open reactions cannot settle completion-based trust evidence');
    }
    const transitions = [
      ...response.intentionUpdates,
      ...response.commitmentUpdates,
      ...response.matterUpdates,
    ]
      .map(campaignTransitionStatus)
      .filter((status): status is string => status !== null);
    if (transitions.some((status) => !OPEN_CONTINUITY_STATUSES.has(status))) {
      issues.push('open reactions cannot resolve continuity obligations');
    }
  } else if (
    response.evidence.length > 0 ||
    response.beliefUpdates.length > 0 ||
    response.intentionUpdates.length > 0 ||
    response.commitmentUpdates.length > 0 ||
    response.matterUpdates.length > 0 ||
    response.relationshipAttitudeUpdate !== null
  ) {
    issues.push('history milestones cannot carry unrelated character-state effects');
  }
  if (issues.length > 0) {
    throw new TypeError(`Campaign scene authority violation: ${issues.join('; ')}`);
  }
  for (const update of response.supportingActorUpdates ?? []) {
    const supporting = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === update.actorId,
    );
    if (supporting === undefined) {
      throw new TypeError('Campaign scene updates an unavailable supporting actor');
    }
    validateCampaignAuthority(
      state,
      {
        ...request,
        actor: supporting.actor,
        supportingActors: [],
        requiredSceneSpeakerIds: [],
        interaction: supporting.interaction,
        allowedEffects: supporting.allowedEffects,
        continuityCreationIds: supporting.continuityCreationIds,
      },
      { ...response, ...update, supportingActorUpdates: [] },
    );
  }
}

function campaignConstraints(
  state: WorldState,
  opportunity: CampaignSceneOpportunityDefinition | null,
  current: ReturnType<typeof currentAttractorContext>,
) {
  return [
    '玩家没有预设路线或标准答案；只回应其实际表达与现场可见行动。',
    '不得使用reader_interlude中的内容；visibleEvents未出现的私谈对当前人物未知。',
    `当前现场：${opportunity?.objective ?? '继续世界现场'}。职责边界：${opportunity?.dutyBoundary ?? '不得替玩家虚构行动'}。`,
    '指标、职责评定与个人传记由独立证据验证和本地规则处理，当前响应不得写入这些状态。',
    '只有人物明确把现场停在等待亲卫回答时，才声明playerResponseExpectation=requested；若这是当前职责中必须立刻完成的答复或行动，才声明duty_required；其余一律声明none。',
    ...(state.campaign.playerSilenceCount > 0
      ? [
          '亲卫已经错过上一项明确等待；本轮可自然追问一句，也可由在场人物自行接管并继续，但必须声明playerResponseExpectation=none，不得再次把现场卡在等待亲卫。',
        ]
      : []),
    ...(current === null
      ? []
      : [
          `当前单链吸引子是“${current.label}”（${current.strength}/${current.status}）。它只提供历史牵引，不是固定台词或唯一动作；只有本轮可见结果确实完成它时才申报progressionAttractorId。`,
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
    : { eventId: event.eventId, actorId: event.actorId, beats: event.beats };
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

function campaignSupportingActors(state: WorldState, actor: WorldCharacterState) {
  const characters = selectAiWorldSupportingCharacters(state, actor);
  return {
    characters,
    contexts: characters.map((supportingActor) => {
      const allowedEffects = effects(turnMode(state, supportingActor.characterId));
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

export function buildCampaignWorldEvolutionRequest(
  state: WorldState,
  requestId: string,
  actorIdInput: CharacterId | string,
  playerInput?: string,
): AiWorldEvolutionRequest {
  const actorId = stableId.character(actorIdInput);
  const actor = state.characterStates.find(
    (item) =>
      item.characterId === actorId &&
      item.present &&
      item.locationId === state.playerState.locationId,
  );
  if (actor === undefined) throw new Error('World actor is not present');
  const mode = turnMode(state, actorId, playerInput);
  const expectation = responseExpectation(state, actorId);
  const allowedEffects = effects(mode);
  const supporting = campaignSupportingActors(state, actor);
  const visibleEvents = relevantWorldEvents(state, actor);
  const opportunity = currentCampaignOpportunity(state);
  const currentAttractor = currentAttractorContext(state);
  const mayAdvanceAttractor = actorMayAdvanceAttractor(state, actor, currentAttractor, opportunity);
  const actions = campaignActions(
    expectation !== 'none',
    mode === 'story_advance',
    opportunity,
    currentAttractor,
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
      beats: event.beats,
    })),
    replyToEvent: campaignReplyToEvent(state),
    responseExpectation: expectation,
    currentAttractor,
    mayAdvanceAttractor,
    allowedActions: actions,
    allowedEffects,
    continuityCreationIds: buildContinuityCreationIds(actor, state.revision + 1, allowedEffects),
    constraints: campaignConstraints(state, opportunity, currentAttractor),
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

function milestoneForResponse(state: WorldState, response: AiWorldEvolutionResponse) {
  const next = nextCampaignMilestone(state);
  return next !== null && response.progressionAttractorId === next.attractorId ? next : null;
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

function campaignAfterOpportunity(
  state: WorldState,
  response: AiWorldEvolutionResponse,
): WorldState['campaign'] {
  if (response.actionTag !== CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG) return state.campaign;
  const opportunityId = currentCampaignOpportunity(state)?.opportunityId;
  if (opportunityId === undefined) return state.campaign;
  return {
    ...state.campaign,
    completedOpportunityIds: [
      ...new Set([...state.campaign.completedOpportunityIds, opportunityId]),
    ],
  };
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
  const milestone = milestoneForResponse(state, response);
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
    campaign: campaignAfterOpportunity(state, response),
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
  const opportunityOwnerId = currentCampaignOpportunity(state)?.ownerCharacterId;
  const opportunityOwner = state.characterStates.find(
    (character) =>
      character.characterId === opportunityOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  if (opportunityOwner !== undefined) return opportunityOwner.characterId;
  const milestoneOwnerId = nextCampaignMilestone(state)?.ownerCharacterId;
  const milestoneOwner = state.characterStates.find(
    (character) =>
      character.characterId === milestoneOwnerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  const ownerId =
    milestoneOwner?.characterId ?? currentCampaignOpportunity(state)?.ownerCharacterId;
  if (ownerId === null || ownerId === undefined) return null;
  const actor = state.characterStates.find(
    (character) =>
      character.characterId === ownerId &&
      character.present &&
      character.locationId === state.playerState.locationId,
  );
  return actor?.characterId ?? null;
}
