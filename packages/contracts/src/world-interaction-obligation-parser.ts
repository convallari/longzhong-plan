import { parseStableId, stableId } from './ids';
import {
  WORLD_INTERACTION_OBLIGATION_KINDS,
  WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
  WORLD_INTERACTION_OBLIGATION_STATUSES,
  type WorldEvent,
  type WorldState,
} from './world';
import { assertExactKeys, readArray, readEnum, readObject, readString } from './validation';

function ids(value: unknown, context: string): readonly string[] {
  const result = readArray(value, context, { maxLength: 20 }).map((item) =>
    parseStableId<string>(item, context),
  );
  if (new Set(result).size !== result.length) throw new TypeError(`${context} must be unique`);
  return result;
}

function alignedEventIds(value: unknown, context: string): readonly string[] {
  return readArray(value, context, { maxLength: 20 }).map((item) =>
    parseStableId<string>(item, context),
  );
}

function parseObligation(value: unknown, index: number) {
  const context = `WorldState.interactionObligations[${index}]`;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'obligationId',
      'sourceEventId',
      'kind',
      'targetCharacterIds',
      'resolvedTargetCharacterIds',
      'resolutionEventIds',
      'resolutionKinds',
      'status',
      'summary',
    ],
    context,
  );
  const targetCharacterIds = ids(object.targetCharacterIds, `${context}.targetCharacterIds`).map(
    stableId.character,
  );
  const resolvedTargetCharacterIds = ids(
    object.resolvedTargetCharacterIds,
    `${context}.resolvedTargetCharacterIds`,
  ).map(stableId.character);
  const resolutionEventIds = alignedEventIds(
    object.resolutionEventIds,
    `${context}.resolutionEventIds`,
  ).map(stableId.domainEvent);
  const resolutionKinds = readArray(object.resolutionKinds ?? [], `${context}.resolutionKinds`, {
    maxLength: 20,
  }).map((resolution, resolutionIndex) =>
    readEnum(
      resolution,
      WORLD_INTERACTION_OBLIGATION_RESOLUTIONS,
      `${context}.resolutionKinds[${resolutionIndex}]`,
    ),
  );
  const status = readEnum(
    object.status,
    WORLD_INTERACTION_OBLIGATION_STATUSES,
    `${context}.status`,
  );
  if (resolvedTargetCharacterIds.some((id) => !targetCharacterIds.includes(id))) {
    throw new TypeError(`${context} resolves a character outside its targets`);
  }
  if (
    resolvedTargetCharacterIds.length !== resolutionEventIds.length ||
    resolvedTargetCharacterIds.length !== resolutionKinds.length
  ) {
    throw new TypeError(`${context} resolution records are not aligned`);
  }
  const allResolved = targetCharacterIds.every((id) => resolvedTargetCharacterIds.includes(id));
  if ((status === 'resolved') !== allResolved) {
    throw new TypeError(`${context} status does not match its resolved targets`);
  }
  return {
    obligationId: parseStableId<string>(object.obligationId, `${context}.obligationId`),
    sourceEventId: stableId.domainEvent(object.sourceEventId),
    kind: readEnum(object.kind, WORLD_INTERACTION_OBLIGATION_KINDS, `${context}.kind`),
    targetCharacterIds,
    resolvedTargetCharacterIds,
    resolutionEventIds,
    resolutionKinds,
    status,
    summary: readString(object.summary, `${context}.summary`, { minLength: 1, maxLength: 240 }),
  };
}

export function parseWorldInteractionObligations(
  value: unknown,
): WorldState['interactionObligations'] {
  if (value === undefined) return [];
  const obligations = readArray(value, 'WorldState.interactionObligations', {
    maxLength: 500,
  }).map(parseObligation);
  const obligationIds = obligations.map((obligation) => obligation.obligationId);
  if (new Set(obligationIds).size !== obligationIds.length) {
    throw new TypeError('WorldState.interactionObligations must be unique');
  }
  return obligations;
}

export function validateWorldInteractionReferences(
  eventLog: readonly WorldEvent[],
  activeInteraction: WorldState['activeInteraction'],
  obligations: WorldState['interactionObligations'],
  characterIds: ReadonlySet<string>,
): void {
  const eventIds = new Set(eventLog.map((event) => event.eventId));
  if (activeInteraction !== null && !eventIds.has(activeInteraction.triggerEventId)) {
    throw new TypeError('WorldState active interaction trigger event is unknown');
  }
  if (activeInteraction !== null && !eventIds.has(activeInteraction.focusEventId)) {
    throw new TypeError('WorldState active interaction focus event is unknown');
  }
  if (eventLog.some((event) => event.rootEventId !== null && !eventIds.has(event.rootEventId))) {
    throw new TypeError('WorldState event root is unknown');
  }
  if (
    eventLog.some((event) =>
      event.beats.some((beat) => beat.kind === 'dialogue' && !characterIds.has(beat.speakerId)),
    )
  ) {
    throw new TypeError('WorldState dialogue references an unknown character');
  }
  for (const obligation of obligations) {
    if (obligation.targetCharacterIds.some((characterId) => !characterIds.has(characterId))) {
      throw new TypeError('WorldState interaction obligation targets an unknown character');
    }
    if (
      !eventIds.has(obligation.sourceEventId) ||
      obligation.resolutionEventIds.some((eventId) => !eventIds.has(eventId))
    ) {
      throw new TypeError('WorldState interaction obligation references an unknown event');
    }
  }
}
