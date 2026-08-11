import { ACT3_HISTORY_ATTRACTORS } from '@longzhong/chapter-content';
import {
  assertAiWorldEvolutionResponseMatchesRequest,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type HistoryAttractorProgress,
  type WorldCharacterState,
  type WorldState,
  type WorldTrustEvidenceKind,
} from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';
import { ACT3_ADVANCE_STORY_ACTION, act3StoryProgressionDestination } from './act3-progression';

const TRUST_DELTA: Readonly<Record<WorldTrustEvidenceKind, number>> = {
  kept_promise: 4,
  accurate_report: 3,
  overreach: -4,
  deception: -8,
  repair: 2,
  considered_expression: 1,
};

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function progressAtTime(
  progress: HistoryAttractorProgress,
  simulationTimeMs: number,
): HistoryAttractorProgress {
  if (progress.status === 'satisfied') return progress;
  const definition = ACT3_HISTORY_ATTRACTORS.find(
    (candidate) => candidate.attractorId === progress.attractorId,
  );
  if (definition === undefined) return progress;
  const pressure =
    simulationTimeMs <= definition.targetTimeMs
      ? 0
      : simulationTimeMs >= definition.latestTimeMs
        ? 100
        : Math.round(
            ((simulationTimeMs - definition.targetTimeMs) /
              (definition.latestTimeMs - definition.targetTimeMs)) *
              100,
          );
  return { ...progress, pressure, status: pressure === 100 ? 'bridging' : 'pending' };
}

function minimumNarrativeTimeForAction(actionTag: string): number {
  const attractorIndex: Readonly<Record<string, number>> = {
    'world-action.act3.confirm-first-visit-absence': 0,
    'world-action.act3.confirm-second-visit-absence': 1,
    'world-action.act3.liu-bei-write-letter': 2,
    'world-action.act3.zhuge-jun-receive-letter': 2,
    'world-action.act3.decide-third-visit': 3,
  };
  const index = attractorIndex[actionTag];
  return index === undefined ? 0 : ACT3_HISTORY_ATTRACTORS[index]!.earliestTimeMs;
}

function nextEventId(state: WorldState) {
  return stableId.domainEvent(`event.world.${state.revision + 1}`);
}

function updateBeliefs(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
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
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  let trust = actor.trustToPlayer;
  const evidence = [...actor.trustEvidence];
  response.evidence.forEach((item, index) => {
    const delta = TRUST_DELTA[item.kind];
    trust = clamp(trust + delta);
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

function satisfyAttractor(
  attractors: readonly HistoryAttractorProgress[],
  attractorId: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  return attractors.map((item) =>
    item.attractorId === attractorId
      ? { ...item, status: 'satisfied' as const, pressure: 100, satisfiedByEventId: eventId }
      : item,
  );
}

function applyHardAction(
  state: WorldState,
  actionTag: string,
  eventId: ReturnType<typeof stableId.domainEvent>,
) {
  let facts = { ...state.facts };
  let attractors = [...state.attractors];
  let sceneId: string = state.sceneId;
  if (actionTag === 'world-action.act3.confirm-first-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 1 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.first-visit-absence', eventId);
    sceneId = 'scene.act3.between-visits';
  } else if (actionTag === 'world-action.act3.confirm-second-visit-absence') {
    facts = { ...facts, 'fact.act3.visit-count': 2 };
    attractors = satisfyAttractor(attractors, 'attractor.act3.second-visit-absence', eventId);
    sceneId = 'scene.act3.second-visit-cottage';
  } else if (actionTag === 'world-action.act3.liu-bei-write-letter') {
    facts = { ...facts, 'fact.act3.letter-written-by-liu-bei': true };
  } else if (actionTag === 'world-action.act3.zhuge-jun-receive-letter') {
    facts = { ...facts, 'fact.act3.letter-received-by-zhuge-jun': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.liu-bei-letter', eventId);
    sceneId = 'scene.act3.return-after-second-visit';
  } else if (actionTag === 'world-action.act3.decide-third-visit') {
    facts = { ...facts, 'fact.act3.third-visit-decided': true };
    attractors = satisfyAttractor(attractors, 'attractor.act3.decide-third-visit', eventId);
    sceneId = 'scene.act3.complete';
  }
  return { facts, attractors, sceneId };
}

function moveWorldGroup(state: WorldState, actor: WorldCharacterState, destination: string | null) {
  if (destination === null) {
    return {
      playerState: state.playerState,
      characters: state.characterStates,
      facts: state.facts,
      sceneId: state.sceneId,
    };
  }
  const source = actor.locationId;
  const leadingGroup = actor.characterId === 'liu-bei';
  const firstVisitComplete = state.attractors[0]?.status === 'satisfied';
  const characters = state.characterStates.map((character) => {
    if (character.characterId === actor.characterId)
      return { ...character, locationId: destination };
    if (
      leadingGroup &&
      character.memoryDepth === 'core' &&
      character.present &&
      character.locationId === source
    ) {
      return { ...character, locationId: destination };
    }
    if (
      destination === character.locationId &&
      character.memoryDepth !== 'core' &&
      (character.characterId !== 'zhuge-jun' || firstVisitComplete)
    ) {
      return { ...character, present: true, nextDecisionAtMs: 0 };
    }
    return character;
  });
  const departedAfterFirstVisit =
    leadingGroup &&
    source === ACT3_WORLD_LOCATIONS.cottage &&
    destination !== ACT3_WORLD_LOCATIONS.cottage &&
    state.attractors[0]?.status === 'satisfied' &&
    state.attractors[1]?.status !== 'satisfied';
  const arrivedForSecondVisit =
    leadingGroup &&
    destination === ACT3_WORLD_LOCATIONS.cottage &&
    state.facts['fact.act3.returned-after-first-visit'] === true &&
    state.attractors[1]?.status !== 'satisfied';
  return {
    playerState:
      leadingGroup && state.playerState.locationId === source
        ? { ...state.playerState, locationId: destination }
        : state.playerState,
    characters,
    facts: {
      ...state.facts,
      ...(departedAfterFirstVisit ? { 'fact.act3.returned-after-first-visit': true } : {}),
      ...(arrivedForSecondVisit ? { 'fact.act3.second-visit-arrived': true } : {}),
    },
    sceneId: arrivedForSecondVisit ? 'scene.act3.second-visit-arrival' : state.sceneId,
  };
}

function claimsForbiddenEarlyMeeting(text: string): boolean {
  const normalized = text.replaceAll(/\s/gu, '');
  return /(?:见到|见过|会见|相见)(?:了)?(?:孔明|诸葛亮)|(?:孔明|诸葛亮)(?:已经)?(?:现身|出来相见|就在眼前)/u.test(
    normalized,
  );
}

function claimsUnavailableLocation(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
): boolean {
  if (response.actionTag === ACT3_ADVANCE_STORY_ACTION) return false;
  return (
    actor.locationId === ACT3_WORLD_LOCATIONS.xinye &&
    /(?:草庐|茅庐|庐门|草庐院门)/u.test(response.observableAction)
  );
}

function claimsDepartureFromResidenceOutsideResidence(
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
): boolean {
  if (
    actor.locationId === ACT3_WORLD_LOCATIONS.xinye ||
    actor.locationId === ACT3_WORLD_LOCATIONS.cottage
  ) {
    return false;
  }
  return /(?:走出|离开)(?:住处|居所|府门|院门)/u.test(
    `${response.publicText}${response.observableAction}`,
  );
}

function contradictsProgressionDestination(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
): boolean {
  if (response.actionTag !== ACT3_ADVANCE_STORY_ACTION) return false;
  const destination = act3StoryProgressionDestination(state, actor);
  const text = `${response.publicText}${response.observableAction}`.replaceAll(/\s/gu, '');
  if (destination === ACT3_WORLD_LOCATIONS.cottage) {
    const reachesCottage = /(?:草庐|茅庐|柴门|隆中)/u.test(text);
    const movesAway = /(?:沿来路而去|离开隆中|踏上归途|返回新野|且先回去|我们且回去)/u.test(text);
    return !reachesCottage || movesAway;
  }
  if (destination === ACT3_WORLD_LOCATIONS.returnRoad) {
    return !/(?:归途|回去|返回|返程|离开草庐|踏上来路)/u.test(text);
  }
  return false;
}

function attributesPlayerInputToAnother(
  request: AiWorldEvolutionRequest,
  publicText: string,
): boolean {
  if (request.playerInput === undefined || !/(?:哈|笑)/u.test(request.playerInput)) return false;
  return /(?:兄长|主公|刘备).{0,6}(?:笑|发笑)|(?:笑|发笑).{0,6}(?:兄长|主公|刘备)/u.test(
    publicText,
  );
}

function claimsUnrecordedPlayerAgreement(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): boolean {
  if (request.playerInput !== undefined) return false;
  return /(?:好[，,。！!]?你既|既然你|你既然|你已经|你已)(?:有心|愿意|愿随|肯|答应|同意|决定|准备)/u.test(
    `${response.publicText}${response.observableAction}`,
  );
}

function claimsUnrecordedVisitHistory(state: WorldState, publicText: string): boolean {
  const visitCount = Number(state.facts['fact.act3.visit-count'] ?? 0);
  return (
    visitCount < 2 &&
    /(?:两次|二次|两顾).{0,12}(?:扑空|不遇|未见|没见|未能见|没能见)/u.test(publicText)
  );
}

function confirmsHardActionOutcome(response: AiWorldEvolutionResponse): boolean {
  const text = `${response.publicText}${response.observableAction}`.replaceAll(/\s/gu, '');
  if (response.actionTag === 'world-action.act3.confirm-first-visit-absence') {
    return /(?:无人应答|无人回应|没有人应|不见人应|未见人应|先生不在|不在家|外出未归)/u.test(text);
  }
  if (response.actionTag === 'world-action.act3.confirm-second-visit-absence') {
    return /(?:(?:家兄|兄长|诸葛先生|孔明).{0,12}(?:不在|外出|未归)|(?:不在|外出|未归).{0,12}(?:家兄|兄长|诸葛先生|孔明))/u.test(
      text,
    );
  }
  if (response.actionTag === 'world-action.act3.liu-bei-write-letter') {
    return /(?:提笔|落笔|写下|亲笔写|书信写成|留书)/u.test(text);
  }
  if (response.actionTag === 'world-action.act3.zhuge-jun-receive-letter') {
    return /(?:接过|收下|接下|收入).{0,8}(?:信|书)|(?:信|书).{0,8}(?:接过|收下|接下|收入)/u.test(
      text,
    );
  }
  if (response.actionTag === 'world-action.act3.decide-third-visit') {
    return /(?:第三|三顾|再访|再来)/u.test(text) && /(?:决定|定要|择日|改日)/u.test(text);
  }
  return true;
}

function repeatsUnchangedActorAction(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): boolean {
  if (request.playerInput !== undefined) return false;
  const previousActorEvent = [...state.eventLog]
    .reverse()
    .find((event) => event.actorId === request.actor.characterId);
  return (
    previousActorEvent?.actionTag === 'world-action.act3.continue-current-goal' &&
    response.actionTag === 'world-action.act3.continue-current-goal' &&
    response.destinationLocationId === null
  );
}

function repeatsPreviouslyAcceptedText(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  publicText: string,
): boolean {
  const normalize = (text: string) => text.replaceAll(/[\s，。！？、；：,.!?;:（）()“”'"—-]/gu, '');
  const candidate = normalize(publicText);
  if (candidate.length < 4) return false;
  return state.eventLog.some(
    (event) =>
      event.actorId === request.actor.characterId && normalize(event.publicText) === candidate,
  );
}

function validateAddressedCharacters(
  state: WorldState,
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
): void {
  for (const addressedId of response.addressedCharacterIds) {
    const addressed = state.characterStates.find(
      (character) => character.characterId === addressedId,
    );
    if (
      addressed === undefined ||
      !addressed.present ||
      addressed.locationId !== actor.locationId
    ) {
      throw new TypeError('World proposal addresses an unavailable character');
    }
  }
}

function updateCharactersAfterProposal(
  characters: readonly WorldCharacterState[],
  actor: WorldCharacterState,
  response: AiWorldEvolutionResponse,
  eventId: ReturnType<typeof stableId.domainEvent>,
  revision: number,
) {
  const trust = updateTrust(actor, response, eventId, revision);
  return characters.map((character) => {
    const observed =
      character.characterId === actor.characterId ||
      response.addressedCharacterIds.includes(character.characterId) ||
      (character.present && character.locationId === actor.locationId);
    if (character.characterId !== actor.characterId) {
      return observed
        ? { ...character, memoryEventIds: [...character.memoryEventIds, eventId] }
        : character;
    }
    return {
      ...character,
      trustToPlayer: trust.trust,
      trustEvidence: trust.evidence,
      beliefs: updateBeliefs(character, response, eventId, revision),
      goals: response.goalUpdate === null ? character.goals : [response.goalUpdate],
      emotionalState: response.emotionalState,
      memoryEventIds: [...character.memoryEventIds, eventId],
      nextDecisionAtMs: Math.max(response.nextDecisionInMs, 45_000),
    };
  });
}

function validateAct3ProposalSemantics(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldCharacterState {
  if (claimsForbiddenEarlyMeeting(`${response.publicText}${response.observableAction}`)) {
    throw new TypeError('World proposal claims an impossible early meeting with Kongming');
  }
  if (attributesPlayerInputToAnother(request, response.publicText)) {
    throw new TypeError('World proposal attributes the player input to another character');
  }
  if (claimsUnrecordedPlayerAgreement(request, response)) {
    throw new TypeError('World proposal claims unrecorded player agreement');
  }
  if (claimsUnrecordedVisitHistory(state, response.publicText)) {
    throw new TypeError('World proposal claims unrecorded visit history');
  }
  if (!confirmsHardActionOutcome(response)) {
    throw new TypeError('World proposal does not establish its hard action outcome');
  }
  if (repeatsUnchangedActorAction(state, request, response)) {
    throw new TypeError('World proposal repeats the actor previous preparation without progress');
  }
  if (repeatsPreviouslyAcceptedText(state, request, response.publicText)) {
    throw new TypeError('World proposal repeats previously accepted text for the same actor');
  }
  if (response.evidence.length > 0 && request.playerInput === undefined) {
    throw new TypeError('Trust evidence requires a player interaction');
  }
  const actor = state.characterStates.find(
    (character) => character.characterId === request.actor.characterId && character.present,
  );
  if (actor === undefined) throw new TypeError('World proposal actor is not present');
  if (claimsUnavailableLocation(actor, response)) {
    throw new TypeError('World proposal observes an unavailable location from Xinye');
  }
  if (claimsDepartureFromResidenceOutsideResidence(actor, response)) {
    throw new TypeError('World proposal departs from a residence while already on the road');
  }
  if (contradictsProgressionDestination(state, actor, response)) {
    throw new TypeError('World proposal text contradicts the structured progression destination');
  }
  validateAddressedCharacters(state, actor, response);
  return actor;
}

export function applyAct3WorldProposal(
  state: WorldState,
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): WorldState {
  if (state.paused) throw new Error('The world is paused');
  if (state.revision !== request.worldRevision)
    throw new TypeError('World request revision is stale');
  assertAiWorldEvolutionResponseMatchesRequest(request, response);
  const actor = validateAct3ProposalSemantics(state, request, response);
  const eventId = nextEventId(state);
  const revision = state.revision + 1;
  const occurredAtMs = Math.max(
    state.simulationTimeMs + response.timeAdvanceMs,
    minimumNarrativeTimeForAction(response.actionTag),
  );
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag)!;
  const event = {
    eventId,
    revision,
    occurredAtMs,
    kind: action.kind === 'speak' ? ('npc_utterance' as const) : ('npc_action' as const),
    actorId: actor.characterId,
    audienceCharacterIds: response.addressedCharacterIds,
    actionTag: response.actionTag,
    publicText: response.publicText,
    observableAction: response.observableAction,
  };
  const progressionDestination =
    response.actionTag === ACT3_ADVANCE_STORY_ACTION
      ? act3StoryProgressionDestination(state, actor)
      : response.destinationLocationId;
  const moved = moveWorldGroup(state, actor, progressionDestination);
  const characters = updateCharactersAfterProposal(
    moved.characters,
    actor,
    response,
    eventId,
    revision,
  );
  const hard = applyHardAction({ ...state, facts: moved.facts }, response.actionTag, eventId);
  return parseWorldState({
    ...state,
    revision,
    simulationTimeMs: occurredAtMs,
    sceneId: hard.sceneId === state.sceneId ? moved.sceneId : hard.sceneId,
    playerState: moved.playerState,
    characterStates: characters,
    facts: hard.facts,
    attractors: hard.attractors.map((item) => progressAtTime(item, occurredAtMs)),
    eventLog: [...state.eventLog, event],
  });
}
