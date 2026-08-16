import { parseStableId, stableId } from './ids';
import {
  AI_WORLD_BELIEF_EVIDENCE_KINDS,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS,
  type AiWorldAllowedAction,
  type AiWorldBeliefUpdateProposal,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type AiWorldCommitmentUpdateProposal,
  type AiWorldIntentionUpdateProposal,
  type AiWorldKnowledgeProposal,
  type AiWorldMatterUpdateProposal,
  type AiWorldStateTransitionProposal,
  type AiWorldTrustEvidenceProposal,
} from './ai-world';
import { parseAiWorldPublicBeats } from './ai-world-public-beat-parser';
import {
  WORLD_KNOWLEDGE_SOURCE_KINDS,
  WORLD_INTERACTION_OBLIGATION_KINDS,
  WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
  WORLD_INTENTION_URGENCIES,
  WORLD_RELATIONSHIP_ATTITUDES,
  WORLD_TRUST_EVIDENCE_KINDS,
} from './world';
import {
  assertExactKeys,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';

const RESPONSE_KEYS = [
  'contractVersion',
  'requestId',
  'basedOnRevision',
  'actionTag',
  'beats',
  'establishedCharacterIds',
  'responseRequiredFromCharacterIds',
  'playerResponseExpectation',
  'interactionObligationKind',
  'interactionObligationResolution',
  'timeAdvanceMs',
  'evidence',
  'beliefUpdates',
  'knowledgeUpdates',
  'intentionUpdates',
  'commitmentUpdates',
  'matterUpdates',
  'relationshipAttitudeUpdate',
  'emotionalState',
  'destinationLocationId',
  'completedActionTag',
  'progressionAttractorId',
  'nextDecisionInMs',
] as const;

const LOCAL_NEXT_DECISION_MS = 45_000;

function id(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

function parseEvidence(value: unknown, index: number): AiWorldTrustEvidenceProposal {
  const context = `AiWorldEvolutionResponse.evidence[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['kind', 'summary'], context);
  return {
    kind: readEnum(object.kind, WORLD_TRUST_EVIDENCE_KINDS, `${context}.kind`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
  };
}

function parseBelief(value: unknown, index: number): AiWorldBeliefUpdateProposal {
  const context = `AiWorldEvolutionResponse.beliefUpdates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['beliefId', 'proposition', 'confidence', 'evidenceKind'], context);
  return {
    beliefId: id(object.beliefId, `${context}.beliefId`),
    proposition: readString(object.proposition, `${context}.proposition`, {
      minLength: 1,
      maxLength: 400,
    }),
    confidence: readInteger(object.confidence, `${context}.confidence`, { min: 0, max: 100 }),
    evidenceKind: readEnum(
      object.evidenceKind,
      AI_WORLD_BELIEF_EVIDENCE_KINDS,
      `${context}.evidenceKind`,
    ),
  };
}

function parseKnowledge(value: unknown, index: number): AiWorldKnowledgeProposal {
  const context = `AiWorldEvolutionResponse.knowledgeUpdates[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(object, ['knowledgeId', 'factId', 'sourceKind'], context);
  return {
    knowledgeId: id(object.knowledgeId, `${context}.knowledgeId`),
    factId: id(object.factId, `${context}.factId`),
    sourceKind: readEnum(object.sourceKind, WORLD_KNOWLEDGE_SOURCE_KINDS, `${context}.sourceKind`),
  };
}

function parseTransition(value: unknown, context: string): AiWorldStateTransitionProposal {
  const object = readObject(value, context);
  assertExactKeys(object, ['targetId', 'status'], context);
  return {
    targetId: id(object.targetId, `${context}.targetId`),
    status: id(object.status, `${context}.status`),
  };
}

function parseIntentionUpdate(value: unknown, context: string): AiWorldIntentionUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(object, ['intentionId', 'summary', 'urgency', 'status'], context);
  if (object.status !== 'active') throw new TypeError(`${context}.status must be active`);
  return {
    intentionId: id(object.intentionId, `${context}.intentionId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    urgency: readEnum(object.urgency, WORLD_INTENTION_URGENCIES, `${context}.urgency`),
    status: 'active',
  };
}

function parseCommitmentUpdate(value: unknown, context: string): AiWorldCommitmentUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(object, ['commitmentId', 'summary', 'madeToCharacterId', 'status'], context);
  if (object.status !== 'active') throw new TypeError(`${context}.status must be active`);
  const madeTo = readString(object.madeToCharacterId, `${context}.madeToCharacterId`, {
    minLength: 1,
    maxLength: 80,
  });
  return {
    commitmentId: id(object.commitmentId, `${context}.commitmentId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    madeToCharacterId: madeTo === 'player' ? 'player' : stableId.character(madeTo),
    status: 'active',
  };
}

function parseMatterUpdate(value: unknown, context: string): AiWorldMatterUpdateProposal {
  const object = readObject(value, context);
  if ('targetId' in object) return parseTransition(value, context);
  assertExactKeys(object, ['matterId', 'summary', 'playerVisible', 'status'], context);
  if (object.status !== 'open') throw new TypeError(`${context}.status must be open`);
  return {
    matterId: id(object.matterId, `${context}.matterId`),
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
    playerVisible: readBoolean(object.playerVisible, `${context}.playerVisible`),
    status: 'open',
  };
}

function parseCollections(object: Record<string, unknown>) {
  const context = 'AiWorldEvolutionResponse';
  return {
    evidence: readArray(object.evidence, `${context}.evidence`, { maxLength: 8 }).map(
      parseEvidence,
    ),
    beliefUpdates: readArray(object.beliefUpdates, `${context}.beliefUpdates`, {
      maxLength: 8,
    }).map(parseBelief),
    knowledgeUpdates: readArray(object.knowledgeUpdates, `${context}.knowledgeUpdates`, {
      maxLength: 8,
    }).map(parseKnowledge),
    intentionUpdates: readArray(object.intentionUpdates, `${context}.intentionUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseIntentionUpdate(item, `${context}.intentionUpdates[${index}]`)),
    commitmentUpdates: readArray(object.commitmentUpdates, `${context}.commitmentUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseCommitmentUpdate(item, `${context}.commitmentUpdates[${index}]`)),
    matterUpdates: readArray(object.matterUpdates, `${context}.matterUpdates`, {
      maxLength: 8,
    }).map((item, index) => parseMatterUpdate(item, `${context}.matterUpdates[${index}]`)),
  };
}

function parseInteractionFields(object: Record<string, unknown>) {
  const context = 'AiWorldEvolutionResponse';
  return {
    establishedCharacterIds:
      object.establishedCharacterIds === undefined || object.establishedCharacterIds === null
        ? []
        : readArray(object.establishedCharacterIds, `${context}.establishedCharacterIds`, {
            maxLength: 20,
          }).map(stableId.character),
    responseRequiredFromCharacterIds:
      object.responseRequiredFromCharacterIds === undefined ||
      object.responseRequiredFromCharacterIds === null
        ? []
        : readArray(
            object.responseRequiredFromCharacterIds,
            `${context}.responseRequiredFromCharacterIds`,
            { maxLength: 2 },
          ).map(stableId.character),
    interactionObligationKind:
      object.interactionObligationKind === undefined || object.interactionObligationKind === null
        ? null
        : readEnum(
            object.interactionObligationKind,
            WORLD_INTERACTION_OBLIGATION_KINDS,
            `${context}.interactionObligationKind`,
          ),
    interactionObligationResolution:
      object.interactionObligationResolution === undefined ||
      object.interactionObligationResolution === null
        ? null
        : readEnum(
            object.interactionObligationResolution,
            WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
            `${context}.interactionObligationResolution`,
          ),
  };
}

export function parseAiWorldEvolutionResponse(value: unknown): AiWorldEvolutionResponse {
  const context = 'AiWorldEvolutionResponse';
  const object = readObject(value, context);
  assertExactKeys(object, RESPONSE_KEYS, context);
  const version = readInteger(object.contractVersion, `${context}.contractVersion`);
  if (version !== AI_WORLD_EVOLUTION_CONTRACT_VERSION) {
    throw new RangeError(`Unsupported ${context} version: ${version}`);
  }
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: stableId.request(object.requestId),
    basedOnRevision: readInteger(object.basedOnRevision, `${context}.basedOnRevision`, { min: 0 }),
    actionTag: id(object.actionTag, `${context}.actionTag`),
    beats: parseAiWorldPublicBeats(object.beats),
    ...parseInteractionFields(object),
    playerResponseExpectation:
      object.playerResponseExpectation === undefined || object.playerResponseExpectation === null
        ? 'none'
        : readEnum(
            object.playerResponseExpectation,
            AI_WORLD_PLAYER_RESPONSE_EXPECTATIONS,
            `${context}.playerResponseExpectation`,
          ),
    timeAdvanceMs: readInteger(object.timeAdvanceMs, `${context}.timeAdvanceMs`, {
      min: 0,
      max: 86_400_000,
    }),
    ...parseCollections(object),
    relationshipAttitudeUpdate:
      object.relationshipAttitudeUpdate === null
        ? null
        : readEnum(
            object.relationshipAttitudeUpdate,
            WORLD_RELATIONSHIP_ATTITUDES,
            `${context}.relationshipAttitudeUpdate`,
          ),
    emotionalState: readString(object.emotionalState, `${context}.emotionalState`, {
      minLength: 1,
      maxLength: 160,
    }),
    destinationLocationId:
      object.destinationLocationId === null
        ? null
        : id(object.destinationLocationId, `${context}.destinationLocationId`),
    completedActionTag:
      object.completedActionTag === undefined || object.completedActionTag === null
        ? null
        : id(object.completedActionTag, `${context}.completedActionTag`),
    progressionAttractorId:
      object.progressionAttractorId === null
        ? null
        : id(object.progressionAttractorId, `${context}.progressionAttractorId`),
    nextDecisionInMs: LOCAL_NEXT_DECISION_MS,
  };
}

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
  if (response.completedActionTag !== null && response.completedActionTag !== response.actionTag) {
    throw new TypeError('AI world completion declaration does not match its selected action');
  }
  if (action.completion === 'required' && response.completedActionTag !== response.actionTag) {
    throw new TypeError('AI world hard action outcome was not declared as completed');
  }
  if (action.completion === 'open' && response.completedActionTag !== null) {
    throw new TypeError('AI world open action cannot declare a required completion');
  }
  if (
    response.destinationLocationId !== null &&
    !action.allowedLocationIds.includes(response.destinationLocationId)
  ) {
    throw new TypeError('AI world destination is not allowed');
  }
  return action;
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

export function assertAiWorldEvolutionResponseMatchesRequest(
  request: AiWorldEvolutionRequest,
  response: AiWorldEvolutionResponse,
): AiWorldEvolutionResponse {
  const action = assertSelectedAction(request, response);
  const visibleCharacterIds = visibleCharactersAfterEncounter(request, response, action);
  const dialogues = response.beats.filter((beat) => beat.kind === 'dialogue');
  if (!response.beats.some((beat) => beat.kind === action.presentation)) {
    throw new TypeError('AI world response is missing its required screenplay beat');
  }
  if (dialogues.some((dialogue) => dialogue.speakerId !== request.actor.characterId)) {
    throw new TypeError('AI world dialogue speaker is not the current actor');
  }
  const addressedCharacterIds = [
    ...new Set(dialogues.flatMap((dialogue) => dialogue.addressedCharacterIds)),
  ];
  const playerResponseExpectation = response.playerResponseExpectation ?? 'none';
  if (
    playerResponseExpectation !== 'none' &&
    !dialogues.some((dialogue) => dialogue.addressedCharacterIds.includes('player'))
  ) {
    throw new TypeError('AI world player response wait must explicitly address the player');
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
  if (addressedCharacterIds.some((characterId) => !visibleCharacterIds.has(characterId))) {
    throw new TypeError('AI world addressed character is not present');
  }
  if (
    response.destinationLocationId !== null &&
    !response.beats.some((beat) => beat.phase === 'action_result')
  ) {
    throw new TypeError('AI world destination requires an action-result beat');
  }
  if (response.progressionAttractorId !== null) {
    if (
      !request.mayAdvanceAttractor ||
      request.currentAttractor === null ||
      response.progressionAttractorId !== request.currentAttractor.attractorId
    ) {
      throw new TypeError('AI world progression does not match the current attractor permission');
    }
    if (!response.beats.some((beat) => beat.phase === 'action_result')) {
      throw new TypeError('AI world attractor progression requires an action-result beat');
    }
  }
  assertObligationResolution(request, response);
  assertFollowups(request, response, action, visibleCharacterIds, addressedCharacterIds);
  if (action.completion === 'required' && response.responseRequiredFromCharacterIds.length > 0) {
    throw new TypeError('AI world required action cannot hand off an immediate followup');
  }
  assertContinuityProposalMatchesRequest(request, response);
  return response;
}

function assertContinuityProposalMatchesRequest(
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
    throw new TypeError('AI world response contains an effect that was not allowed');
  }
  const assertCreationSlot = (creations: readonly string[], slot: string | null, label: string) => {
    if (creations.length > 1 || (creations.length === 1 && creations[0] !== slot)) {
      throw new TypeError(`AI world response did not use the reserved ${label} creation ID`);
    }
  };
  assertCreationSlot(
    response.knowledgeUpdates.map((update) => update.knowledgeId),
    request.continuityCreationIds.knowledgeId,
    'knowledge',
  );
  assertCreationSlot(
    response.intentionUpdates.flatMap((update) =>
      'intentionId' in update ? [update.intentionId] : [],
    ),
    request.continuityCreationIds.intentionId,
    'intention',
  );
  assertCreationSlot(
    response.commitmentUpdates.flatMap((update) =>
      'commitmentId' in update ? [update.commitmentId] : [],
    ),
    request.continuityCreationIds.commitmentId,
    'commitment',
  );
  assertCreationSlot(
    response.matterUpdates.flatMap((update) => ('matterId' in update ? [update.matterId] : [])),
    request.continuityCreationIds.matterId,
    'matter',
  );
}
