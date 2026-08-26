import {
  stableId,
  type AiWorldCommitmentCreationProposal,
  type AiWorldCommitmentUpdateProposal,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type AiWorldIntentionCreationProposal,
  type AiWorldIntentionUpdateProposal,
  type AiWorldMatterCreationProposal,
  type AiWorldMatterUpdateProposal,
  type AiWorldStateTransitionProposal,
  type AiWorldSupportingActorUpdateProposal,
  type WorldCharacterState,
  type WorldState,
  type WorldTrustEvidenceKind,
} from '@longzhong/contracts';

const LOCAL_DECISION_DELAY_MS = 25_000;

const TRUST_DELTA: Readonly<Record<WorldTrustEvidenceKind, number>> = {
  kept_promise: 4,
  accurate_report: 3,
  overreach: -4,
  deception: -8,
  repair: 2,
  considered_expression: 1,
};

function updateBeliefs(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  let beliefs = [...actor.beliefs];
  for (const update of response.beliefUpdates) {
    const existing = beliefs.find((belief) => belief.beliefId === update.beliefId);
    const next = {
      beliefId: update.beliefId,
      proposition: update.proposition,
      confidence: update.confidence,
      evidenceEventIds: [
        ...(existing?.evidenceEventIds ?? []),
        ...(update.evidenceKind === 'supports' ? [eventId] : []),
      ],
      contradictionEventIds: [
        ...(existing?.contradictionEventIds ?? []),
        ...(update.evidenceKind === 'contradicts' ? [eventId] : []),
      ],
      updatedRevision: revision,
    };
    beliefs = [...beliefs.filter((belief) => belief.beliefId !== update.beliefId), next];
  }
  return beliefs;
}

function updateTrust(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  let trust = actor.trustToPlayer;
  const evidence = [...actor.trustEvidence];
  response.evidence.forEach((item, index) => {
    const delta = TRUST_DELTA[item.kind];
    trust = Math.max(0, Math.min(100, trust + delta));
    evidence.push({
      evidenceId: `trust-evidence.${actor.characterId}.${revision}.${index + 1}`,
      kind: item.kind,
      sourceEventId: eventId,
      summary: item.summary,
      delta,
      resultingTrust: trust,
    });
  });
  return { trust, evidence };
}

function isTransition(
  update:
    AiWorldIntentionUpdateProposal | AiWorldCommitmentUpdateProposal | AiWorldMatterUpdateProposal,
): update is AiWorldStateTransitionProposal {
  return 'targetId' in update;
}

function isIntentionCreation(
  update: AiWorldIntentionUpdateProposal,
): update is AiWorldIntentionCreationProposal {
  return 'intentionId' in update;
}

function isCommitmentCreation(
  update: AiWorldCommitmentUpdateProposal,
): update is AiWorldCommitmentCreationProposal {
  return 'commitmentId' in update;
}

function isMatterCreation(
  update: AiWorldMatterUpdateProposal,
): update is AiWorldMatterCreationProposal {
  return 'matterId' in update;
}

function transitionStatuses<T extends object, K extends keyof T>(
  items: readonly T[],
  idKey: K,
  updates: readonly AiWorldStateTransitionProposal[],
  eventId?: ReturnType<typeof stableId.domainEvent>,
) {
  return items.map((item) => {
    const update = updates.find((candidate) => candidate.targetId === String(item[idKey]));
    if (update === undefined) return item;
    return {
      ...item,
      status: update.status,
      ...(eventId === undefined ? {} : { resolutionEventId: eventId }),
    } as T;
  });
}

function updateIntentions(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  const transitions = response.intentionUpdates.filter(isTransition);
  const creations = response.intentionUpdates.filter(isIntentionCreation);
  return [
    ...transitionStatuses(actor.intentions, 'intentionId', transitions),
    ...creations.map((creation) => ({ ...creation, sourceEventId: eventId })),
  ];
}

function updateCommitments(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  const transitions = response.commitmentUpdates.filter(isTransition);
  const creations = response.commitmentUpdates.filter(isCommitmentCreation);
  return [
    ...transitionStatuses(actor.commitments, 'commitmentId', transitions, eventId),
    ...creations.map((creation) => ({
      ...creation,
      sourceEventId: eventId,
      resolutionEventId: null,
    })),
  ];
}

function updateMatters(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  const transitions = response.matterUpdates.filter(isTransition);
  const creations = response.matterUpdates.filter(isMatterCreation);
  return [
    ...transitionStatuses(actor.unresolvedMatters, 'matterId', transitions, eventId),
    ...creations.map((creation) => ({
      ...creation,
      sourceEventId: eventId,
      resolutionEventId: null,
    })),
  ];
}

function updateActor(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse | AiWorldSupportingActorUpdateProposal,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
  occurredAtMs: number,
): WorldCharacterState {
  const trust = updateTrust(actor, response, eventId, revision);
  return {
    ...actor,
    trustToPlayer: trust.trust,
    trustEvidence: trust.evidence,
    beliefs: updateBeliefs(actor, response, eventId, revision),
    knowledge: [
      ...actor.knowledge,
      ...response.knowledgeUpdates.map((knowledge) => ({ ...knowledge, sourceEventId: eventId })),
    ],
    intentions: updateIntentions(actor, response, eventId),
    commitments: updateCommitments(actor, response, eventId),
    unresolvedMatters: updateMatters(actor, response, eventId),
    relationshipToPlayer:
      response.relationshipAttitudeUpdate === null
        ? actor.relationshipToPlayer
        : { attitude: response.relationshipAttitudeUpdate, sourceEventId: eventId },
    emotionalState: response.emotionalState,
    memoryEventIds: [...actor.memoryEventIds, eventId],
    nextDecisionAtMs: occurredAtMs + LOCAL_DECISION_DELAY_MS,
  };
}

export function updateCharactersAfterProposal(
  characters: readonly WorldCharacterState[],
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
  occurredAtMs: number,
) {
  const addressedCharacterIds = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? beat.addressedCharacterIds : [],
  );
  return characters.map((character) => {
    if (character.characterId === actor.characterId) {
      return updateActor(character, response, eventId, revision, occurredAtMs);
    }
    const supportingUpdate = (response.supportingActorUpdates ?? []).find(
      (update) => update.actorId === character.characterId,
    );
    if (supportingUpdate !== undefined) {
      return updateActor(character, supportingUpdate, eventId, revision, occurredAtMs);
    }
    const observed =
      addressedCharacterIds.includes(character.characterId) ||
      (character.present && character.locationId === actor.locationId);
    return observed
      ? { ...character, memoryEventIds: [...character.memoryEventIds, eventId] }
      : character;
  });
}

function validateTransitionTargets(
  updates: readonly AiWorldStateTransitionProposal[],
  ids: readonly string[],
  statuses: readonly string[],
): void {
  if (
    updates.some((update) => !ids.includes(update.targetId) || !statuses.includes(update.status))
  ) {
    throw new TypeError('World proposal contains an invalid continuity transition');
  }
}

function validateCreationIds(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
  revision: number,
): void {
  const validate = <T>(
    prefix: string,
    creations: readonly T[],
    getId: (creation: T) => string,
    existing: readonly string[],
  ) => {
    creations.forEach((creation, index) => {
      const value = getId(creation);
      const expected = `${prefix}.${actor.characterId}.${revision}.${index + 1}`;
      if (value !== expected || existing.includes(value)) {
        throw new TypeError('World proposal invented a continuity identifier');
      }
    });
  };
  validate(
    'intention',
    response.intentionUpdates.filter(isIntentionCreation),
    (creation) => creation.intentionId,
    actor.intentions.map((item) => item.intentionId),
  );
  validate(
    'commitment',
    response.commitmentUpdates.filter(isCommitmentCreation),
    (creation) => creation.commitmentId,
    actor.commitments.map((item) => item.commitmentId),
  );
  validate(
    'matter',
    response.matterUpdates.filter(isMatterCreation),
    (creation) => creation.matterId,
    actor.unresolvedMatters.map((item) => item.matterId),
  );
}

function validateNewCommitments(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const addressedCharacterIds = response.beats.flatMap((beat) =>
    beat.kind === 'dialogue' ? beat.addressedCharacterIds : [],
  );
  const creations = response.commitmentUpdates.filter(isCommitmentCreation);
  if (creations.length === 0) return;
  if (request.turnMode === 'observer_reaction') {
    throw new TypeError('Observer reaction cannot create a commitment');
  }
  for (const creation of creations) {
    if (creation.madeToCharacterId === 'player') {
      if (request.playerInput === undefined) {
        throw new TypeError('World proposal makes an unaddressed player commitment');
      }
      continue;
    }
    const recipient = state.characterStates.find(
      (character) => character.characterId === creation.madeToCharacterId,
    );
    if (
      recipient === undefined ||
      !recipient.present ||
      !addressedCharacterIds.includes(recipient.characterId)
    ) {
      throw new TypeError('World proposal makes a commitment to an unavailable character');
    }
  }
}

function validateSupportingTransitions(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  for (const update of response.supportingActorUpdates ?? []) {
    const supporting = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === update.actorId,
    );
    const established = response.establishedCharacterIds?.includes(update.actorId) ?? false;
    const actor = state.characterStates.find(
      (candidate) => candidate.characterId === update.actorId && (candidate.present || established),
    );
    if (supporting === undefined || actor === undefined) {
      throw new TypeError('World proposal updates an unavailable supporting actor');
    }
    const role = supporting.interaction?.role;
    const turnMode =
      role === 'interjector'
        ? ('observer_reaction' as const)
        : role === 'followup'
          ? ('npc_reply' as const)
          : role === 'primary'
            ? ('player_reply' as const)
            : ('story_advance' as const);
    validateStructuredTransitions(
      state,
      actor,
      {
        ...request,
        actor: supporting.actor,
        supportingActors: [],
        requiredSceneSpeakerIds: [],
        interaction: supporting.interaction,
        turnMode,
        allowedEffects: supporting.allowedEffects,
        continuityCreationIds: supporting.continuityCreationIds,
      },
      { ...response, ...update, supportingActorUpdates: [] },
    );
  }
}

export function validateStructuredTransitions(
  state: WorldState,
  actor: WorldCharacterState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const requiredEffects = [
    ...(response.evidence.length > 0 ? ['trust_evidence'] : []),
    ...(response.beliefUpdates.length > 0 ? ['belief'] : []),
    ...(response.knowledgeUpdates.length > 0 ? ['knowledge'] : []),
    ...(response.intentionUpdates.length > 0 ? ['intention'] : []),
    ...(response.commitmentUpdates.length > 0 ? ['commitment'] : []),
    ...(response.matterUpdates.length > 0 ? ['matter'] : []),
    ...(response.relationshipAttitudeUpdate === null ? [] : ['attitude']),
  ];
  if (requiredEffects.some((effect) => !request.allowedEffects.includes(effect))) {
    throw new TypeError('World proposal contains an effect that was not allowed');
  }
  response.knowledgeUpdates.forEach((knowledge, index) => {
    if (!(knowledge.factId in state.facts)) {
      throw new TypeError('World proposal references an unknown fact');
    }
    if (
      knowledge.knowledgeId !== `knowledge.${actor.characterId}.${state.revision + 1}.${index + 1}`
    ) {
      throw new TypeError('World proposal invented a knowledge identifier');
    }
  });
  validateCreationIds(actor, response, state.revision + 1);
  validateNewCommitments(state, request, response);
  validateTransitionTargets(
    response.intentionUpdates.filter(isTransition),
    actor.intentions.map((item) => item.intentionId),
    ['active', 'suspended', 'fulfilled', 'abandoned'],
  );
  validateTransitionTargets(
    response.commitmentUpdates.filter(isTransition),
    actor.commitments.map((item) => item.commitmentId),
    ['active', 'fulfilled', 'released', 'broken'],
  );
  validateTransitionTargets(
    response.matterUpdates.filter(isTransition),
    actor.unresolvedMatters.map((item) => item.matterId),
    ['open', 'resolved', 'abandoned'],
  );
  if (actor.characterId !== request.actor.characterId) return;
  validateSupportingTransitions(state, request, response);
}
