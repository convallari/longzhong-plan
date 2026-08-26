import type {
  AiWorldAllowedAction,
  AiWorldEvolutionRequest,
  AiWorldEvolutionResponse,
  AiWorldSupportingActorUpdateProposal,
} from './ai-world';

function assertSelectedAction(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): AiWorldAllowedAction {
  if (response.requestId !== request.requestId) throw new TypeError('AI world requestId mismatch');
  if (response.basedOnRevision !== request.worldRevision) {
    throw new TypeError('AI world response revision is stale');
  }
  const action = request.allowedActions.find((item) => item.actionTag === response.actionTag);
  if (action === undefined) throw new TypeError('AI world action is not allowed');
  if (
    response.destinationLocationId !== null &&
    !action.allowedLocationIds.includes(response.destinationLocationId)
  ) {
    throw new TypeError('AI world destination is not allowed');
  }
  return action;
}

function assertResolutionMatchesAction(
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
): void {
  if (action.kind === 'player_action_result') {
    if (response.resolution.kind !== 'player_action_result') {
      throw new TypeError('AI world explicit player action must use one player action result');
    }
    return;
  }
  if (action.completion === 'required') {
    if (
      response.resolution.kind !== 'world_action_result' ||
      response.resolution.status !== 'success'
    ) {
      throw new TypeError(
        'AI world required action must resolve as one successful world action result',
      );
    }
    return;
  }
  const expectedKind = action.kind === 'speak' ? 'scene_response' : 'world_action_result';
  if (response.resolution.kind !== expectedKind) {
    throw new TypeError('AI world resolution kind does not match its selected action');
  }
}

function visibleCharactersAfterEncounter(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
): ReadonlySet<string> {
  const encounterable = new Set(
    request.encounterableCharacters.map((character) => character.characterId),
  );
  const allowedEstablishedIds = action.establishCharacterIds ?? [];
  const establishedCharacterIds = response.establishedCharacterIds ?? [];
  if (
    establishedCharacterIds.length !== allowedEstablishedIds.length ||
    establishedCharacterIds.some(
      (characterId) =>
        !allowedEstablishedIds.includes(characterId) || !encounterable.has(characterId),
    )
  ) {
    throw new TypeError('AI world response establishes an unavailable encounter');
  }
  return new Set([
    ...request.presentCharacters.map((character) => character.characterId),
    ...establishedCharacterIds,
    'player',
  ]);
}

const OBLIGATION_RESOLUTIONS: Readonly<Record<string, readonly string[]>> = {
  answer: ['answered', 'refused', 'deferred', 'silence'],
  decide: ['answered', 'accepted_by_action', 'refused', 'deferred', 'silence'],
  perform: ['accepted_by_action', 'refused', 'deferred', 'silence'],
  acknowledge: ['answered', 'accepted_by_action', 'refused', 'deferred', 'silence'],
  respond: ['answered', 'accepted_by_action', 'refused', 'deferred', 'silence'],
};

function assertObligationResolution(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): void {
  const resolvingObligation = request.interaction?.obligationId != null;
  if (resolvingObligation !== (response.interactionObligationResolution !== null)) {
    throw new TypeError('AI world interaction obligation resolution does not match its reply');
  }
  const obligationKind = request.interaction?.obligationKind;
  if (
    obligationKind != null &&
    response.interactionObligationResolution != null &&
    !OBLIGATION_RESOLUTIONS[obligationKind]!.includes(response.interactionObligationResolution)
  ) {
    throw new TypeError('AI world interaction obligation uses an incompatible resolution');
  }
}

function assertSupportingObligationResolution(
  supporting: NonNullable<AiWorldEvolutionRequest['supportingActors']>[number],
  update: AiWorldSupportingActorUpdateProposal,
): void {
  const resolvingObligation = supporting.interaction?.obligationId != null;
  if (resolvingObligation !== (update.interactionObligationResolution !== null)) {
    throw new TypeError('AI world supporting interaction obligation resolution does not match');
  }
  const obligationKind = supporting.interaction?.obligationKind;
  if (
    obligationKind != null &&
    update.interactionObligationResolution != null &&
    !OBLIGATION_RESOLUTIONS[obligationKind]!.includes(update.interactionObligationResolution)
  ) {
    throw new TypeError(
      'AI world supporting interaction obligation uses an incompatible resolution',
    );
  }
}

function assertFollowups(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
  visibleCharacterIds: ReadonlySet<string>,
  addressedCharacterIds: readonly string[],
): void {
  const followups = response.responseRequiredFromCharacterIds;
  const requiredFollowups = action.requiredFollowupCharacterIds ?? [];
  if (new Set(followups).size !== followups.length) {
    throw new TypeError('AI world response contains duplicate followups');
  }
  if (followups.length > request.followup.maxNewResponses) {
    throw new TypeError('AI world response exceeds its followup capacity');
  }
  if (
    requiredFollowups.length > 0 &&
    (requiredFollowups.length !== followups.length ||
      requiredFollowups.some((characterId, index) => followups[index] !== characterId))
  ) {
    throw new TypeError('AI world response did not preserve its required interaction handoff');
  }
  if (
    action.interactionObligationKind !== undefined &&
    (action.interactionObligationKind ?? null) !== response.interactionObligationKind
  ) {
    throw new TypeError('AI world response interaction obligation does not match its action');
  }
  if (followups.length > 0 !== (response.interactionObligationKind !== null)) {
    throw new TypeError('AI world response handoff must declare one interaction obligation');
  }
  for (const followup of followups) {
    if (
      followup === request.actor.characterId ||
      !request.followup.eligibleCharacterIds.includes(followup) ||
      !visibleCharacterIds.has(followup)
    ) {
      throw new TypeError('AI world response cannot request this followup');
    }
    if (requiredFollowups.length === 0 && !addressedCharacterIds.includes(followup)) {
      throw new TypeError('AI world followup character must be explicitly addressed');
    }
  }
  if (followups.length > 0 && (action.kind === 'move' || response.destinationLocationId !== null)) {
    throw new TypeError('AI world actor cannot leave while requesting an immediate followup');
  }
}

function assertSceneSpeakers(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
) {
  const dialogues = response.beats.filter((beat) => beat.kind === 'dialogue');
  if (
    action.presentation === 'dialogue'
      ? !dialogues.some((dialogue) => dialogue.speakerId === request.actor.characterId)
      : !response.beats.some((beat) => beat.kind === action.presentation)
  ) {
    throw new TypeError('AI world response is missing its required screenplay beat');
  }
  const approvedSpeakerIds = new Set([
    request.actor.characterId,
    ...(request.supportingActors ?? []).map((supporting) => supporting.actor.characterId),
  ]);
  if (dialogues.some((dialogue) => !approvedSpeakerIds.has(dialogue.speakerId))) {
    throw new TypeError('AI world dialogue speaker is not an approved scene actor');
  }
  const actualSpeakerIds = new Set(dialogues.map((dialogue) => dialogue.speakerId));
  const requiredSpeakerIds = request.requiredSceneSpeakerIds ?? [];
  if (requiredSpeakerIds.some((speakerId) => !actualSpeakerIds.has(speakerId))) {
    throw new TypeError('AI world response is missing a required scene speaker');
  }
  const updates = response.supportingActorUpdates ?? [];
  if (new Set(updates.map((update) => update.actorId)).size !== updates.length) {
    throw new TypeError('AI world response contains duplicate supporting actor updates');
  }
  const supportingSpeakerIds = [...actualSpeakerIds].filter(
    (speakerId) => speakerId !== request.actor.characterId,
  );
  if (
    updates.some((update) => !supportingSpeakerIds.includes(update.actorId)) ||
    supportingSpeakerIds.some(
      (speakerId) => !updates.some((update) => update.actorId === speakerId),
    )
  ) {
    throw new TypeError(
      'AI world supporting actor updates must match supporting dialogue speakers',
    );
  }
  return { dialogues, actualSpeakerIds, supportingActorUpdates: updates };
}

function assertOutcomeShape(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
  dialogues: ReturnType<typeof assertSceneSpeakers>['dialogues'],
): readonly string[] {
  const addressedCharacterIds = [
    ...new Set(dialogues.flatMap((dialogue) => dialogue.addressedCharacterIds)),
  ];
  const playerResponseExpectation = response.playerResponseExpectation ?? 'none';
  const lastBeat = response.beats.at(-1);
  if (
    playerResponseExpectation !== 'none' &&
    (lastBeat?.kind !== 'dialogue' || !lastBeat.addressedCharacterIds.includes('player'))
  ) {
    throw new TypeError(
      'AI world player response wait must end on a dialogue addressed to the player',
    );
  }
  if (
    playerResponseExpectation !== 'none' &&
    (action.completion === 'required' || response.responseRequiredFromCharacterIds.length > 0)
  ) {
    throw new TypeError('AI world player response wait cannot overlap another required outcome');
  }
  if (
    dialogues.length === 0 &&
    (response.responseRequiredFromCharacterIds.length > 0 ||
      response.interactionObligationKind !== null ||
      response.commitmentUpdates.some((update) => 'commitmentId' in update))
  ) {
    throw new TypeError('AI world response requires a dialogue beat for speech-bound effects');
  }
  if (
    response.destinationLocationId !== null &&
    (response.resolution.kind !== 'world_action_result' || response.resolution.status !== 'success')
  ) {
    throw new TypeError('AI world destination requires one successful world action result');
  }
  if (
    response.resolution.kind === 'scene_response' &&
    response.beats.some((beat) => beat.phase !== 'current_scene')
  ) {
    throw new TypeError('AI world scene response cannot contain action-result beats');
  }
  if (
    response.resolution.kind !== 'scene_response' &&
    !response.beats.some((beat) => beat.phase === 'action_result')
  ) {
    throw new TypeError('AI world action result requires a visible action-result beat');
  }
  return addressedCharacterIds;
}

function assertSceneStopOwnership(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  dialogues: ReturnType<typeof assertSceneSpeakers>['dialogues'],
): void {
  const lastDialogue = dialogues.at(-1);
  if (
    lastDialogue === undefined ||
    lastDialogue.speakerId === request.actor.characterId ||
    (response.playerResponseExpectation ?? 'none') !== 'none'
  ) {
    return;
  }
  const supporting = (request.supportingActors ?? []).find(
    (candidate) => candidate.actor.characterId === lastDialogue.speakerId,
  );
  const update = (response.supportingActorUpdates ?? []).find(
    (candidate) => candidate.actorId === lastDialogue.speakerId,
  );
  const closesExistingReply =
    supporting?.interaction?.obligationId != null &&
    update?.interactionObligationResolution != null;
  if (!closesExistingReply) {
    throw new TypeError(
      'AI world micro-scene must let the primary actor close after an optional supporting actor turn',
    );
  }
}

function assertPlayerActionResult(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
  action: AiWorldAllowedAction,
): void {
  if (action.kind !== 'player_action_result') return;
  if (request.replyToEvent?.kind !== 'player_action') {
    throw new TypeError('AI world player action result requires an explicit player action');
  }
  if (action.completion !== 'required') {
    throw new TypeError('AI world player action result must be completed in the current turn');
  }
  const firstBeat = response.beats[0];
  if (firstBeat?.kind !== 'stage_direction' || firstBeat.phase !== 'action_result') {
    throw new TypeError('AI world player action result must begin with an action-result narration');
  }
  if ((response.playerResponseExpectation ?? 'none') !== 'none') {
    throw new TypeError('AI world player action result cannot immediately ask the player again');
  }
  if (response.destinationLocationId !== null) {
    throw new TypeError('AI world player action result cannot move implicitly');
  }
}

function assertContinuityProposalMatchesCapabilities(
  allowedEffects: readonly string[],
  continuityCreationIds: AiWorldEvolutionRequest['continuityCreationIds'],
  response: Pick<
    AiWorldEvolutionResponse,
    | 'evidence'
    | 'beliefUpdates'
    | 'knowledgeUpdates'
    | 'intentionUpdates'
    | 'commitmentUpdates'
    | 'matterUpdates'
    | 'relationshipAttitudeUpdate'
  >,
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
  if (requiredEffects.some((effect) => !allowedEffects.includes(effect))) {
    throw new TypeError('AI world response contains an effect that was not allowed');
  }
  const assertCreationSlot = (creations: readonly string[], slot: string | null, label: string) => {
    if (creations.length > 1 || (creations.length === 1 && creations[0] !== slot)) {
      throw new TypeError(`AI world response did not use the reserved ${label} creation ID`);
    }
  };
  assertCreationSlot(
    response.knowledgeUpdates.map((update) => update.knowledgeId),
    continuityCreationIds.knowledgeId,
    'knowledge',
  );
  assertCreationSlot(
    response.intentionUpdates.flatMap((update) =>
      'intentionId' in update ? [update.intentionId] : [],
    ),
    continuityCreationIds.intentionId,
    'intention',
  );
  assertCreationSlot(
    response.commitmentUpdates.flatMap((update) =>
      'commitmentId' in update ? [update.commitmentId] : [],
    ),
    continuityCreationIds.commitmentId,
    'commitment',
  );
  assertCreationSlot(
    response.matterUpdates.flatMap((update) => ('matterId' in update ? [update.matterId] : [])),
    continuityCreationIds.matterId,
    'matter',
  );
}

function assertSupportingUpdates(
  request: AiWorldEvolutionRequest,
  updates: readonly AiWorldSupportingActorUpdateProposal[],
): void {
  for (const update of updates) {
    const supporting = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === update.actorId,
    );
    if (supporting === undefined) {
      throw new TypeError('AI world response updates an unapproved supporting actor');
    }
    assertSupportingObligationResolution(supporting, update);
    assertContinuityProposalMatchesCapabilities(
      supporting.allowedEffects,
      supporting.continuityCreationIds,
      update,
    );
  }
}

export function assertAiWorldEvolutionResponseMatchesRequest(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): AiWorldEvolutionResponse {
  const action = assertSelectedAction(request, response);
  assertResolutionMatchesAction(response, action);
  const visibleCharacterIds = visibleCharactersAfterEncounter(request, response, action);
  const scene = assertSceneSpeakers(request, response, action);
  const addressedCharacterIds = assertOutcomeShape(request, response, action, scene.dialogues);
  assertSceneStopOwnership(request, response, scene.dialogues);
  assertPlayerActionResult(request, response, action);
  if (addressedCharacterIds.some((characterId) => !visibleCharacterIds.has(characterId))) {
    throw new TypeError('AI world addressed character is not present');
  }
  assertObligationResolution(request, response);
  if (
    response.responseRequiredFromCharacterIds.some((characterId) =>
      scene.actualSpeakerIds.has(characterId),
    )
  ) {
    throw new TypeError(
      'AI world response cannot schedule a followup scene actor who already spoke',
    );
  }
  assertFollowups(request, response, action, visibleCharacterIds, addressedCharacterIds);
  if (action.completion === 'required' && response.responseRequiredFromCharacterIds.length > 0) {
    throw new TypeError('AI world required action cannot hand off an immediate followup');
  }
  assertContinuityProposalMatchesCapabilities(
    request.allowedEffects,
    request.continuityCreationIds,
    response,
  );
  assertSupportingUpdates(request, scene.supportingActorUpdates);
  return response;
}
