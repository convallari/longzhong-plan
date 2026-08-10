import {
  assertExactKeys,
  parseStableId,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  readString,
  stableId,
} from '@longzhong/contracts';

import type { ContentInteractionWindow } from './schema';
import {
  CONTENT_INTERACTION_MODES,
  CONTENT_INTERACTION_PARTICIPATION,
  CONTENT_INTERACTION_RESUME,
} from './schema';

const INTERACTION_WINDOW_KEYS = [
  'windowId',
  'modes',
  'audibleSpeakerIds',
  'candidateIds',
  'fallbackCandidateId',
  'suggestedCandidateIds',
  'participation',
  'resume',
  'maxAiResponses',
  'freeText',
  'idle',
] as const;

function interactionWindowId(value: unknown, context: string) {
  const id = parseStableId<'ContentInteractionWindowId'>(value, context);
  if (!id.startsWith('interaction-window.')) {
    throw new TypeError(`${context} must start with 'interaction-window.'`);
  }
  return id;
}

function assertUnique<T>(values: readonly T[], context: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${context} must not contain duplicates`);
  }
}

function parseIdle(
  value: unknown,
  context: string,
  audibleSpeakerIds: readonly string[],
): ContentInteractionWindow['idle'] {
  if (value === null) return null;
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['delayMs', 'candidateId', 'fallbackText', 'observableReaction'],
    context,
  );
  const candidateId =
    object.candidateId === null ? null : stableId.interactionCandidate(object.candidateId);
  if (candidateId !== null && audibleSpeakerIds.length === 0) {
    throw new TypeError(`${context} candidate requires an audible speaker`);
  }
  return {
    delayMs: readInteger(object.delayMs, `${context}.delayMs`, { min: 8_000, max: 60_000 }),
    candidateId,
    fallbackText: readString(object.fallbackText, `${context}.fallbackText`, {
      minLength: 1,
      maxLength: 160,
    }),
    observableReaction: readString(object.observableReaction, `${context}.observableReaction`, {
      minLength: 1,
      maxLength: 160,
    }),
  };
}

export function parseContentInteractionWindow(
  value: unknown,
  context: string,
): ContentInteractionWindow {
  const object = readObject(value, context);
  assertExactKeys(object, INTERACTION_WINDOW_KEYS, context);
  const modes = readArray(object.modes, `${context}.modes`, {
    minLength: 1,
    maxLength: CONTENT_INTERACTION_MODES.length,
  }).map((mode, index) => readEnum(mode, CONTENT_INTERACTION_MODES, `${context}.modes[${index}]`));
  const audibleSpeakerIds = readArray(object.audibleSpeakerIds, `${context}.audibleSpeakerIds`, {
    maxLength: 12,
  }).map((speakerId, index) =>
    parseStableId<'ContentSpeakerId'>(speakerId, `${context}.audibleSpeakerIds[${index}]`),
  );
  const candidateIds = readArray(object.candidateIds, `${context}.candidateIds`, {
    maxLength: 20,
  }).map((candidateId) => stableId.interactionCandidate(candidateId));
  const suggestedCandidateIds = readArray(
    object.suggestedCandidateIds,
    `${context}.suggestedCandidateIds`,
    { maxLength: 4 },
  ).map((candidateId) => stableId.interactionCandidate(candidateId));
  const fallbackCandidateId =
    object.fallbackCandidateId === null
      ? null
      : stableId.interactionCandidate(object.fallbackCandidateId);
  assertUnique(modes, `${context}.modes`);
  assertUnique(audibleSpeakerIds, `${context}.audibleSpeakerIds`);
  assertUnique(candidateIds, `${context}.candidateIds`);
  if (
    new Set(suggestedCandidateIds).size !== suggestedCandidateIds.length ||
    suggestedCandidateIds.some((candidateId) => !candidateIds.includes(candidateId))
  ) {
    throw new TypeError(`${context}.suggestedCandidateIds must be a unique subset of candidateIds`);
  }
  const freeText = readBoolean(object.freeText, `${context}.freeText`);
  if (freeText && audibleSpeakerIds.length === 0) {
    throw new TypeError(`${context}.freeText requires at least one audible speaker`);
  }
  if (
    (freeText && (fallbackCandidateId === null || !candidateIds.includes(fallbackCandidateId))) ||
    (!freeText && fallbackCandidateId !== null)
  ) {
    throw new TypeError(`${context}.fallbackCandidateId must name the free-text fallback`);
  }
  const idle = parseIdle(object.idle, `${context}.idle`, audibleSpeakerIds);
  if (idle !== null && idle.candidateId !== null && candidateIds.includes(idle.candidateId)) {
    throw new TypeError(`${context}.idle candidate must not be an executable candidate`);
  }
  return {
    windowId: interactionWindowId(object.windowId, `${context}.windowId`),
    modes,
    audibleSpeakerIds,
    candidateIds,
    fallbackCandidateId,
    suggestedCandidateIds,
    participation: readEnum(
      object.participation,
      CONTENT_INTERACTION_PARTICIPATION,
      `${context}.participation`,
    ),
    resume: readEnum(object.resume, CONTENT_INTERACTION_RESUME, `${context}.resume`),
    maxAiResponses: readInteger(object.maxAiResponses, `${context}.maxAiResponses`, {
      min: 0,
      max: 4,
    }),
    freeText,
    idle,
  };
}
