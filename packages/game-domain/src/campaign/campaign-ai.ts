import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
  type CampaignSceneOpportunityDefinition,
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
  type AiWorldVisibleBeat,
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
  relevantWorldEvents,
} from '../world/world-request-context';
import { CAMPAIGN_BRIDGE_ACTION_TAG, campaignActions } from './campaign-ai-actions';

const FREE_SCENE_TRUST_EVIDENCE = new Set(['considered_expression', 'overreach', 'deception']);
const OPEN_CONTINUITY_STATUSES = new Set(['active', 'suspended', 'open']);

function dialogueAudience(
  beats: AiWorldEvolutionResponse['beats'],
): readonly (CharacterId | 'player')[] {
  return [
    ...new Set(
      beats.flatMap((beat) => (beat.kind === 'dialogue' ? beat.addressedCharacterIds : [])),
    ),
  ];
}

function definitionFor(state: WorldState) {
  return SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId)!;
}

export function currentCampaignOpportunity(
  state: WorldState,
): CampaignSceneOpportunityDefinition | null {
  const definition = definitionFor(state);
  const exact = definition.opportunities.find((item) => item.sceneId === state.sceneId);
  if (definition.sceneHookId === undefined && exact !== undefined) return exact;
  return (
    [...definition.opportunities]
      .reverse()
      .find(
        (item) =>
          (item.scenePrerequisiteFactIds?.every((factId) => state.facts[factId] === true) ??
            true) &&
          (item.scenePrerequisiteAttractorIds?.every(
            (attractorId) =>
              state.attractors.find((attractor) => attractor.attractorId === attractorId)
                ?.status === 'satisfied',
          ) ??
            true),
      ) ??
    exact ??
    null
  );
}

function prerequisitesSatisfied(state: WorldState, definition: HistoryAttractorDefinition) {
  return definition.prerequisiteAttractorIds.every(
    (id) =>
      state.attractors.find((attractor) => attractor.attractorId === id)?.status === 'satisfied',
  );
}

export function nextCampaignMilestone(state: WorldState): HistoryAttractorDefinition | null {
  return (
    SIX_ACT_HISTORY_ATTRACTORS.find(
      (definition) =>
        definition.actId === state.actId &&
        state.attractors.find((item) => item.attractorId === definition.attractorId)?.status !==
          'satisfied' &&
        prerequisitesSatisfied(state, definition),
    ) ?? null
  );
}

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

function transitionStatus(update: object): string | null {
  return 'targetId' in update && 'status' in update && typeof update.status === 'string'
    ? update.status
    : null;
}

function validateCampaignAuthority(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const issues: string[] = [];
  if (
    action.actionTag === CAMPAIGN_BRIDGE_ACTION_TAG &&
    response.progressionAttractorId !== request.currentAttractor?.attractorId
  ) {
    issues.push('required history bridge must complete the current attractor');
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
      .map(transitionStatus)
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
  const visibleEvents = relevantWorldEvents(state, actor);
  const opportunity = currentCampaignOpportunity(state);
  const currentAttractor = currentAttractorContext(state);
  const mayAdvanceAttractor = actorMayAdvanceAttractor(state, actor, currentAttractor);
  const actions = campaignActions(expectation !== 'none', currentAttractor, mayAdvanceAttractor);
  return parseAiWorldEvolutionRequest({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId,
    chapterId: state.chapterId,
    actId: state.actId,
    sceneId: state.sceneId,
    worldRevision: state.revision,
    simulationTimeMs: state.simulationTimeMs,
    turnMode: mode,
    interaction:
      state.activeInteraction === null
        ? null
        : {
            interactionId: state.activeInteraction.interactionId,
            rootEventId: state.activeInteraction.triggerEventId,
            role:
              state.activeInteraction.plannedTurns.find((item) => item.actorId === actorId)?.role ??
              'primary',
            reason:
              state.activeInteraction.plannedTurns.find((item) => item.actorId === actorId)
                ?.reason ?? 'addressed',
            obligationId: null,
            obligationKind: null,
          },
    followup: {
      eligibleCharacterIds: [],
      alreadyScheduledCharacterIds:
        state.activeInteraction?.plannedTurns.map((item) => item.actorId) ?? [],
      maxNewResponses: 0,
    },
    actor: buildAiWorldActorContext(state, actor),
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

function normalizedBeatSignature(beats: readonly AiWorldVisibleBeat[]): string {
  return JSON.stringify(
    beats.map((beat) => ({
      ...beat,
      text: beat.text.trim().replace(/\s+/g, ' '),
    })),
  );
}

function validateAutonomousNovelty(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  if (request.turnMode !== 'story_advance') return;
  const signature = normalizedBeatSignature(response.beats);
  const duplicatesVisibleEvent = request.visibleEvents.some(
    (event) =>
      event.actorId === request.actor.characterId &&
      normalizedBeatSignature(event.beats) === signature,
  );
  if (duplicatesVisibleEvent) {
    throw new TypeError('Autonomous world proposal duplicates a recent visible event');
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
  validateCampaignAuthority(request, response);
  validateStructuredTransitions(state, actor, request, response);
  validateAudience(state, actor, response);
  validateAutonomousNovelty(request, response);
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
    audienceCharacterIds: dialogueAudience(response.beats),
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
